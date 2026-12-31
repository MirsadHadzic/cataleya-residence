// lib/reportImport.ts
// Saves a platform's report: exact prices, commission, guests and countries for reservations
// we have from the calendar, and older reservations that we do not have yet.
// Works in two steps with the same input: first a preview, then the same thing saved. The plan
// is made again before saving, so nothing sent back from the browser is trusted.
import type { Prisma } from '@prisma/client'
import { getChannel, isChannelKey } from '@/lib/channels'
import { nightsOf } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { parseReport, type Cell, type ParsedReport, type ReportedStay } from '@/lib/platformReport'
import { prisma } from '@/lib/prisma'
import { RecordError, atNoon, clearEmptyMarks, describeStay, findTaken, lockApartment, rangeOf, writeHistory, type Actor, type Tx } from '@/lib/record'
import { planImport, type ImportPlan } from '@/lib/reportMatch'

export interface ImportRequest {
  channel: string
  /** The table as it was read from the file, or pasted from Excel */
  rows: Cell[][]
  /** Which apartment a property name in the report means; '' is for a report without names */
  apartments: Record<string, string>
}

export interface ImportResult {
  plan: ImportPlan
  problems: ParsedReport['problems']
  /** Names in the report that could not be matched with an apartment ('' when it has none) */
  unknownNames: string[]
}

const plain = (value: string) => value.toLowerCase().replace(/\s+/g, ' ').trim()

/** "Cataleya 1 - Two-Bedroom Apartment" is Cataleya 1, but "Cataleya 12" is not. */
export function guessApartment(property: string, apartments: { id: string; name: string }[]): string | null {
  const found = apartments.filter(({ name }) => {
    const at = plain(property).indexOf(plain(name))
    return at >= 0 && !/^\d/.test(plain(property).slice(at + plain(name).length))
  })
  return found.length === 1 ? found[0].id : null
}

async function makePlan(tx: Tx | typeof prisma, request: ImportRequest): Promise<ImportResult> {
  const { channel, rows } = request
  if (!isChannelKey(channel) || getChannel(channel).kind !== 'PLATFORM') throw new RecordError('Izaberite platformu.')
  let parsed: ParsedReport
  try {
    parsed = parseReport(rows)
  } catch (error) {
    throw new RecordError(error instanceof Error ? error.message : 'Fajl se ne može pročitati.')
  }
  if (parsed.stays.length === 0) throw new RecordError('U fajlu nema nijedne rezervacije.')
  const apartments = await tx.apartment.findMany({ select: { id: true, name: true } })
  const known = new Set(apartments.map((a) => a.id))
  const apartmentFor = (property: string | null) => {
    const chosen = request.apartments[property ?? '']
    if (chosen && known.has(chosen)) return chosen
    return property ? guessApartment(property, apartments) : null
  }
  const bookings = await tx.booking.findMany({ orderBy: { checkIn: 'asc' } })
  const plan = planImport({
    channel, rows: parsed.stays, apartmentFor,
    saved: bookings.map((b) => ({ id: b.id, apartmentId: b.apartmentId, channel: b.channel ?? '', ...rangeOf(b), status: b.status, reference: b.externalRef })),
  })
  const unknownNames = [...new Set(plan.steps.filter((s) => s.type === 'ASK_APARTMENT').map((s) => s.row.property ?? ''))]
  return { plan, problems: parsed.problems, unknownNames }
}

export const previewImport = (request: ImportRequest) => makePlan(prisma, request)

const cents = (amount: number) => Math.round(amount * 100) / 100

/** What the report says about a reservation; empty cells never erase what we have. */
function fieldsOf(row: ReportedStay, now: Date) {
  const total = row.total === null ? null : cents(row.total)
  return {
    verifiedAt: now,
    ...(row.reference ? { externalRef: row.reference } : {}),
    ...(row.country ? { guestCountry: row.country } : {}),
    ...(row.bookedOn ? { bookedAt: atNoon(row.bookedOn) } : {}),
    ...(row.commission === null ? {} : { commissionAmount: cents(row.commission) }),
    ...(total === null ? {} : { totalPrice: total, pricePerNight: cents(total / nightsOf(row.from, row.to)), priceCurrency: 'EUR' }),
  } satisfies Prisma.BookingUncheckedUpdateInput
}

export interface SavedImport extends ImportResult {
  filled: number
  added: number
  cancelled: number
}

export async function saveImport(request: ImportRequest, actor: Actor = 'IMPORT', now = new Date()): Promise<SavedImport> {
  return prisma.$transaction(async (tx) => {
    const apartments = await tx.apartment.findMany({ select: { id: true, name: true }, orderBy: { id: 'asc' } })
    for (const { id } of apartments) await lockApartment(tx, id)
    const nameOf = (id: string) => apartments.find((a) => a.id === id)?.name ?? ''
    const result: SavedImport = { ...await makePlan(tx, request), filled: 0, added: 0, cancelled: 0 }

    for (const step of result.plan.steps) {
      const { row } = step
      const price = row.total === null ? 'bez cijene' : `${formatMoney(cents(row.total))}${row.commission === null ? '' : `, provizija ${formatMoney(cents(row.commission))}`}`
      if (step.type === 'FILL') {
        const before = await tx.booking.findUniqueOrThrow({ where: { id: step.stayId } })
        const data: Prisma.BookingUncheckedUpdateInput = { ...fieldsOf(row, before.verifiedAt ?? now), missingSince: null }
        if (row.guest && !before.guestName) data.guestName = row.guest.slice(0, 120)
        if (step.revive) Object.assign(data, { status: 'CONFIRMED', syncState: null })
        if (step.datesChanged) {
          // The report is right about dates, unless another guest already holds one of the nights.
          const { bookings } = await findTaken(tx, before.apartmentId, row, before.id)
          if (bookings.length === 0) Object.assign(data, { checkIn: atNoon(row.from), checkOut: atNoon(row.to) })
        }
        const same = Object.entries(data).every(([key, value]) => {
          const old = before[key as keyof typeof before]
          return old instanceof Date && value instanceof Date ? old.getTime() === value.getTime() : old === value
        })
        if (same) continue
        const saved = await tx.booking.update({ where: { id: before.id }, data })
        await clearEmptyMarks(tx, saved.apartmentId, rangeOf(saved))
        await writeHistory(tx, actor, `Iz izvještaja: ${describeStay(saved, nameOf(saved.apartmentId))}, ${price}.`, { bookingId: saved.id, apartmentId: saved.apartmentId })
        result.filled += 1
      } else if (step.type === 'ADD') {
        // Two rows of one report can hold the same night; the first one stays.
        const { bookings } = await findTaken(tx, step.apartmentId, row)
        if (bookings.length > 0) continue
        const saved = await tx.booking.create({
          data: {
            apartmentId: step.apartmentId, checkIn: atNoon(row.from), checkOut: atNoon(row.to), status: 'CONFIRMED', source: 'MANUAL',
            channel: request.channel, guestName: row.guest?.slice(0, 120) ?? null, ...fieldsOf(row, now),
          },
        })
        await clearEmptyMarks(tx, step.apartmentId, row)
        await writeHistory(tx, actor, `Dodano iz izvještaja: ${describeStay(saved, nameOf(step.apartmentId))}, ${price}.`, { bookingId: saved.id, apartmentId: step.apartmentId })
        result.added += 1
      } else if (step.type === 'CANCEL') {
        const saved = await tx.booking.update({
          where: { id: step.stayId },
          data: { status: 'CANCELLED', syncState: null, verifiedAt: now, ...(row.reference ? { externalRef: row.reference } : {}) },
        })
        await writeHistory(tx, actor, `Otkazano prema izvještaju: ${describeStay(saved, nameOf(saved.apartmentId))}`, { bookingId: saved.id, apartmentId: saved.apartmentId })
        result.cancelled += 1
      }
    }
    return result
  }, { timeout: 50_000 })
}
