// lib/record.ts
// Every change to reservations and to the daily record goes through this file, so the rules
// hold wherever the change starts: no two guests in one night, platform data stays as the
// platform sent it, and each change leaves a line in the history.
import type { Booking, Prisma, ReportSettings } from '@prisma/client'
import {
  channelIsLocked, channelOf, foundLabel, getChannel, isChannelKey, isFoundKey, isFromPlatform,
} from '@/lib/channels'
import { countryName, countryOfPhone, isCountryCode } from '@/lib/countries'
import { dayKey, eachNight, isDayKey, nightsOf, nightsText, stayTextWithYear, todayKey } from '@/lib/dates'
import { toRanges, type Range } from '@/lib/ledger'
import { formatMoney, isCurrency, toEur } from '@/lib/money'
import { prisma } from '@/lib/prisma'
import { sourceOfRequest } from '@/lib/visitSource'

/** PARTNER, ADMIN and ENTRY are the logins (lib/auth.ts). The rest is done by the site itself. */
export type Actor = 'PARTNER' | 'ADMIN' | 'ENTRY' | 'SITE' | 'SYNC' | 'IMPORT'
export type Tx = Prisma.TransactionClient

/** A rule was broken. The message is in Bosnian and meant for the host. */
export class RecordError extends Error {}

const MAX_NIGHTS = 90
const HALF_DAY = 12 * 60 * 60 * 1000

/** Stays are saved at noon, so that no time zone can move them to another day. */
export const atNoon = (day: string) => new Date(`${day}T12:00:00.000Z`)
export const rangeOf = (booking: Pick<Booking, 'checkIn' | 'checkOut'>): Range => ({
  from: dayKey(booking.checkIn), to: dayKey(booking.checkOut),
})
const cents = (amount: number) => Math.round(amount * 100) / 100

/** Changes of one apartment wait for each other, so two entries cannot take the same night. */
export async function lockApartment(tx: Tx, apartmentId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${apartmentId}))`
}

export async function writeHistory(
  tx: Tx, actor: Actor, text: string, ids: { bookingId?: string; apartmentId?: string } = {}
) {
  await tx.auditLog.create({ data: { actor, text, ...ids } })
}

/**
 * Lines about commissions and the agreed percentage start with this word, and only the settlement
 * page shows them. The other texts are from lines written before that page was separate.
 */
const SETTLEMENT_LINE = 'Obračun: '
const IS_SETTLEMENT_LINE: Prisma.AuditLogWhereInput = {
  OR: [{ text: { startsWith: SETTLEMENT_LINE } }, ...['dogovoreni dio', 'ime partnera', 'provizija'].map((word) => ({ text: { contains: word } }))],
}

/** Newest first. `settlement`: only the lines about commissions and the agreed percentage. */
export function readHistory({ take, bookingId, settlement = false }: { take: number; bookingId?: string; settlement?: boolean }) {
  return prisma.auditLog.findMany({
    where: { bookingId, ...(settlement ? IS_SETTLEMENT_LINE : { NOT: IS_SETTLEMENT_LINE }) }, orderBy: { createdAt: 'desc' }, take,
  })
}

/** "Telefon, Cataleya 1, 5. do 8. januara 2027." */
export function describeStay(booking: Booking, apartmentName: string): string {
  const { from, to } = rangeOf(booking)
  return `${channelOf(booking).label}, ${apartmentName}, ${stayTextWithYear(from, to)}`
}

export function assertRange(from: unknown, to: unknown): asserts from is string {
  if (!isDayKey(from) || !isDayKey(to)) throw new RecordError('Izaberite dan dolaska i dan odlaska.')
  if (to <= from) throw new RecordError('Odlazak mora biti poslije dolaska.')
  if (nightsOf(from, to) > MAX_NIGHTS) throw new RecordError(`Boravak može imati najviše ${MAX_NIGHTS} noći.`)
}

async function apartmentNameOf(tx: Tx, id: string): Promise<string> {
  const apartment = await tx.apartment.findUnique({ where: { id }, select: { name: true } })
  if (!apartment) throw new RecordError('Apartman nije pronađen.')
  return apartment.name
}

/** Everything that holds a night of the range. Compared by day, whatever hour was saved. */
export async function findTaken(tx: Tx, apartmentId: string, range: Range, ignoreId?: string) {
  const until = new Date(atNoon(range.to).getTime() + HALF_DAY)
  const after = new Date(atNoon(range.from).getTime() - HALF_DAY)
  const bookings = await tx.booking.findMany({
    where: {
      apartmentId, status: 'CONFIRMED', checkIn: { lt: until }, checkOut: { gt: after },
      ...(ignoreId ? { id: { not: ignoreId } } : {}),
    },
  })
  const blocks = await tx.blockedDate.findMany({ where: { apartmentId, startDate: { lt: until }, endDate: { gt: after } } })
  const holds = (other: Range) => other.from < range.to && range.from < other.to
  return {
    bookings: bookings.filter((booking) => holds(rangeOf(booking))),
    blocks: blocks.filter((block) => holds({ from: dayKey(block.startDate), to: dayKey(block.endDate) })),
  }
}

async function assertFree(tx: Tx, apartmentId: string, range: Range, ignoreId?: string) {
  const { bookings, blocks } = await findTaken(tx, apartmentId, range, ignoreId)
  if (bookings[0]) {
    const other = rangeOf(bookings[0])
    throw new RecordError(`Ove noći su već zauzete: ${channelOf(bookings[0]).label}, ${stayTextWithYear(other.from, other.to)}`)
  }
  if (blocks[0]) throw new RecordError(`Ove noći su zatvorene${blocks[0].reason ? ` (${blocks[0].reason})` : ''}.`)
}

/** A night with a guest cannot also be marked as empty. */
export async function clearEmptyMarks(tx: Tx, apartmentId: string, range: Range) {
  await tx.dayCheck.deleteMany({ where: { apartmentId, night: { gte: range.from, lt: range.to } } })
}

// --- Reservations ------------------------------------------------------------

export interface NewStay extends Range {
  apartmentId: string
  /** Keys from lib/channels.ts */
  channel: string
  foundVia: string | null
  country: string | null
  /** Total price as typed */
  amount: number
  currency: string
  guest?: string | null
  phone?: string | null
  email?: string | null
  guests?: number
  notes?: string | null
}

const text = (value: string | null | undefined, limit: number) => value?.trim().slice(0, limit) || null

/** A reservation entered by hand: phone, WhatsApp, a guest at the door... */
export async function addStay(input: NewStay, actor: Actor, now = new Date()): Promise<Booking> {
  const { apartmentId, from, to, channel, amount, currency } = input
  assertRange(from, to)
  if (!isChannelKey(channel) || channel === 'WEB') throw new RecordError('Izaberite kako je gost rezervisao.')
  if (!isCurrency(currency) || !(amount > 0)) throw new RecordError('Upišite cijenu, npr. 160.')
  const direct = getChannel(channel).kind === 'DIRECT'
  const total = cents(toEur(amount, currency))
  const phone = text(input.phone, 40)

  return prisma.$transaction(async (tx) => {
    await lockApartment(tx, apartmentId)
    const apartmentName = await apartmentNameOf(tx, apartmentId)
    if (!direct) {
      const feed = await tx.channelFeed.findUnique({ where: { apartmentId_channel: { apartmentId, channel } } })
      if (feed?.importUrl) throw new RecordError(`${getChannel(channel).label} je povezan i sam upisuje rezervacije.`)
    }
    await assertFree(tx, apartmentId, { from, to })
    const booking = await tx.booking.create({
      data: {
        apartmentId, checkIn: atNoon(from), checkOut: atNoon(to), guests: input.guests ?? 1,
        status: 'CONFIRMED', source: 'MANUAL', channel,
        foundVia: direct && isFoundKey(input.foundVia) ? input.foundVia : null,
        // Entered afterwards: nobody knows when the guest booked.
        bookedAt: from >= todayKey(now) ? now : null,
        guestName: text(input.guest, 120), guestPhone: phone, guestEmail: text(input.email, 200),
        guestCountry: isCountryCode(input.country) ? input.country : countryOfPhone(phone),
        totalPrice: total, pricePerNight: cents(total / nightsOf(from, to)), priceCurrency: currency,
        notes: text(input.notes, 2000),
      },
    })
    await clearEmptyMarks(tx, apartmentId, { from, to })
    await writeHistory(tx, actor, `Dodano: ${describeStay(booking, apartmentName)}, ${formatMoney(total, currency)}.`, { bookingId: booking.id, apartmentId })
    return booking
  })
}

/** A request from the site becomes a reservation, if the nights are still free. */
export async function confirmRequest(id: string, pricePerNight: number): Promise<Booking> {
  return prisma.$transaction(async (tx) => {
    const request = await tx.bookingInquiry.findUnique({ where: { id }, include: { apartment: { select: { name: true } } } })
    if (!request) throw new RecordError('Zahtjev nije pronađen.')
    await lockApartment(tx, request.apartmentId)
    const range = { from: dayKey(request.checkIn), to: dayKey(request.checkOut) }
    // Confirmed only once, however many times the button is pressed; undone if the nights are taken.
    const { count } = await tx.bookingInquiry.updateMany({ where: { id, status: { in: ['PENDING', 'CONTACTED'] } }, data: { status: 'CONFIRMED' } })
    if (count === 0) throw new RecordError(request.status === 'CANCELLED' ? 'Otkazani zahtjev se ne može potvrditi.' : 'Ovaj zahtjev je već potvrđen.')
    await assertFree(tx, request.apartmentId, range)
    const total = cents(nightsOf(range.from, range.to) * pricePerNight)
    const booking = await tx.booking.create({
      data: {
        apartmentId: request.apartmentId, checkIn: atNoon(range.from), checkOut: atNoon(range.to), guests: request.guests,
        status: 'CONFIRMED', source: 'WEBSITE', guestName: request.name, guestEmail: request.email, guestPhone: request.phone,
        pricePerNight, totalPrice: total, notes: request.message, ...sourceOfRequest(request),
      },
    })
    await clearEmptyMarks(tx, request.apartmentId, range)
    await writeHistory(tx, 'SITE', `Potvrđen zahtjev sa sajta: ${describeStay(booking, request.apartment.name)}, ${formatMoney(total)}.`, { bookingId: booking.id, apartmentId: request.apartmentId })
    return booking
  })
}

async function openBooking(tx: Tx, id: string) {
  const booking = await tx.booking.findUnique({ where: { id }, include: { apartment: { select: { name: true } } } })
  if (!booking) throw new RecordError('Rezervacija nije pronađena.')
  return booking
}

export async function setPrice(id: string, amount: number, currency: string, actor: Actor): Promise<Booking> {
  if (!isCurrency(currency) || !(amount > 0)) throw new RecordError('Upišite cijenu, npr. 160.')
  return prisma.$transaction(async (tx) => {
    const booking = await openBooking(tx, id)
    if (booking.verifiedAt && booking.totalPrice !== null) throw new RecordError('Cijena je iz izvještaja platforme i zaključana je.')
    const total = cents(toEur(amount, currency))
    const { from, to } = rangeOf(booking)
    const saved = await tx.booking.update({
      where: { id },
      data: { totalPrice: total, pricePerNight: cents(total / nightsOf(from, to)), priceCurrency: currency },
    })
    const before = booking.totalPrice === null ? 'Upisana cijena' : `Promijenjena cijena s ${formatMoney(booking.totalPrice)}`
    await writeHistory(tx, actor, `${before} na ${formatMoney(total)}: ${describeStay(booking, booking.apartment.name)}`, { bookingId: id, apartmentId: booking.apartmentId })
    return saved
  })
}

export interface StayChanges {
  apartmentId?: string
  from?: string
  to?: string
  channel?: string
  foundVia?: string | null
  country?: string | null
  guest?: string | null
  phone?: string | null
  email?: string | null
  guests?: number
  notes?: string | null
  /** false: a direct stay that is not part of the partner's deal */
  partnerShare?: boolean
}

/** Changes a reservation. What the system recorded by itself (source, platform dates) is locked. */
export async function changeStay(id: string, changes: StayChanges, actor: Actor): Promise<Booking> {
  return prisma.$transaction(async (tx) => {
    const booking = await openBooking(tx, id)
    const now = rangeOf(booking)
    const next = { apartmentId: changes.apartmentId ?? booking.apartmentId, from: changes.from ?? now.from, to: changes.to ?? now.to }
    const moved = next.apartmentId !== booking.apartmentId || next.from !== now.from || next.to !== now.to
    const channel = channelOf(booking)
    const newChannel = changes.channel !== undefined && changes.channel !== channel.key

    if (moved && isFromPlatform(booking)) throw new RecordError(`Apartman i datumi dolaze s platforme ${channel.label} i zaključani su.`)
    if (newChannel && channelIsLocked(booking)) throw new RecordError('Izvor je upisan automatski i zaključan je.')
    if (newChannel && (!isChannelKey(changes.channel) || changes.channel === 'WEB')) throw new RecordError('Izaberite kako je gost rezervisao.')

    const lines: string[] = []
    const data: Prisma.BookingUncheckedUpdateInput = {}
    const note = (label: string, before: string | null, after: string | null) => {
      if ((before || null) !== (after || null)) lines.push(`${label}: ${before || 'prazno'} → ${after || 'prazno'}`)
    }
    if (moved) {
      assertRange(next.from, next.to)
      // Always in the same order, so two moves can never wait for each other.
      for (const apartmentId of [...new Set([booking.apartmentId, next.apartmentId])].sort()) await lockApartment(tx, apartmentId)
      await assertFree(tx, next.apartmentId, next, id)
      const name = await apartmentNameOf(tx, next.apartmentId)
      note('apartman', booking.apartment.name, name)
      note('datumi', stayTextWithYear(now.from, now.to), stayTextWithYear(next.from, next.to))
      Object.assign(data, { apartmentId: next.apartmentId, checkIn: atNoon(next.from), checkOut: atNoon(next.to) })
      if (booking.totalPrice !== null) data.pricePerNight = cents(booking.totalPrice / nightsOf(next.from, next.to))
      await clearEmptyMarks(tx, next.apartmentId, next)
    }
    if (newChannel) {
      note('rezervisao', channel.label, getChannel(changes.channel!).label)
      data.channel = changes.channel
    }
    if (changes.foundVia !== undefined) {
      const value = isFoundKey(changes.foundVia) ? changes.foundVia : null
      note('našao nas', foundLabel(booking.foundVia), foundLabel(value))
      data.foundVia = value
    }
    if (changes.country !== undefined) {
      const value = isCountryCode(changes.country) ? changes.country : null
      note('država', countryName(booking.guestCountry), countryName(value))
      data.guestCountry = value
    }
    // Personal data is changed, but not repeated in the history.
    const personal: [keyof StayChanges, 'guestName' | 'guestPhone' | 'guestEmail' | 'notes', string, number][] = [
      ['guest', 'guestName', 'ime gosta', 120], ['phone', 'guestPhone', 'telefon', 40], ['email', 'guestEmail', 'email', 200], ['notes', 'notes', 'napomena', 2000],
    ]
    for (const [key, column, label, limit] of personal) {
      if (changes[key] === undefined) continue
      const value = text(changes[key] as string | null, limit)
      if (value === booking[column]) continue
      data[column] = value
      lines.push(`${label} promijenjeno`)
    }
    if (changes.guests !== undefined && changes.guests >= 1 && changes.guests <= 20 && changes.guests !== booking.guests) {
      note('broj gostiju', String(booking.guests), String(changes.guests))
      data.guests = changes.guests
    }
    if (changes.partnerShare !== undefined && changes.partnerShare !== (booking.partnerShare ?? true)) {
      data.partnerShare = changes.partnerShare
    }
    if (lines.length === 0 && data.partnerShare === undefined) return booking

    const saved = await tx.booking.update({ where: { id }, data })
    const ids = { bookingId: id, apartmentId: booking.apartmentId }
    const what = describeStay(booking, booking.apartment.name)
    if (lines.length > 0) await writeHistory(tx, actor, `Promijenjeno: ${what} ${lines.join('; ')}.`, ids)
    if (data.partnerShare !== undefined) await writeHistory(tx, actor, `${SETTLEMENT_LINE}${what} ${data.partnerShare ? 'Ulazi' : 'Ne ulazi'} u dogovoreni dio.`, ids)
    return saved
  })
}

/**
 * Cancels a direct stay, or a platform stay that its platform no longer shows. Nothing is
 * deleted: a wrong entry (`mistake`) stays in the history too, it just is not a cancelled guest.
 */
export async function cancelStay(id: string, actor: Actor, mistake = false): Promise<Booking> {
  return prisma.$transaction(async (tx) => {
    const booking = await openBooking(tx, id)
    if (booking.status === 'CANCELLED') return booking
    if (isFromPlatform(booking) && !booking.missingSince) {
      throw new RecordError(`Ova rezervacija se otkazuje na platformi ${channelOf(booking).label}. Kad je tamo otkazana, ovdje nestane sama.`)
    }
    const saved = await tx.booking.update({ where: { id }, data: { status: 'CANCELLED', syncState: mistake ? 'MISTAKE' : null } })
    const price = booking.totalPrice === null ? 'bez cijene' : formatMoney(booking.totalPrice)
    await writeHistory(tx, actor, `${mistake ? 'Pogrešan unos uklonjen' : 'Otkazano'}: ${describeStay(booking, booking.apartment.name)}, ${price}.`, { bookingId: id, apartmentId: booking.apartmentId })
    return saved
  })
}

/**
 * Answers "who closed these dates on the platform?" for an entry of a calendar that does not
 * tell reservations from closed dates. `ours`: the host closed them, there is no guest.
 */
export async function answerClosure(id: string, ours: boolean, actor: Actor): Promise<Booking> {
  return prisma.$transaction(async (tx) => {
    const booking = await openBooking(tx, id)
    if (!booking.externalUid || booking.verifiedAt) throw new RecordError('Ova rezervacija je potvrđena na platformi.')
    const saved = await tx.booking.update({
      where: { id },
      data: ours ? { status: 'CANCELLED', syncState: 'CLOSED_BY_US' } : { status: 'CONFIRMED', syncState: null },
    })
    if (!ours) await clearEmptyMarks(tx, booking.apartmentId, rangeOf(booking))
    await writeHistory(tx, actor, `${ours ? 'Nije rezervacija, datume je zatvorio domaćin' : 'Potvrđeno da je rezervacija'}: ${describeStay(booking, booking.apartment.name)}`, { bookingId: id, apartmentId: booking.apartmentId })
    return saved
  })
}

// --- Daily record --------------------------------------------------------------

/** Marks passed nights as "not reserved". Returns the nights that were really added, for undo. */
export async function markEmpty(apartmentId: string, range: Range, actor: Actor, today = todayKey()): Promise<string[]> {
  assertRange(range.from, range.to)
  if (range.to > today) throw new RecordError('Označiti se mogu samo noći koje su prošle.')
  return prisma.$transaction(async (tx) => {
    await lockApartment(tx, apartmentId)
    const name = await apartmentNameOf(tx, apartmentId)
    const { bookings, blocks } = await findTaken(tx, apartmentId, range)
    const taken = [...bookings.map(rangeOf), ...blocks.map((b) => ({ from: dayKey(b.startDate), to: dayKey(b.endDate) }))]
    const marked = new Set((await tx.dayCheck.findMany({
      where: { apartmentId, night: { gte: range.from, lt: range.to } }, select: { night: true },
    })).map((check) => check.night))
    const nights = eachNight(range.from, range.to)
      .filter((night) => !marked.has(night) && !taken.some((t) => t.from <= night && night < t.to))
    if (nights.length === 0) return []
    await tx.dayCheck.createMany({ data: nights.map((night) => ({ apartmentId, night })), skipDuplicates: true })
    await writeHistory(tx, actor, `Nije rezervisano: ${name}, ${nightsList(nights)}`, { apartmentId })
    return nights
  })
}

/** Takes back marks that were added by mistake. */
export async function unmarkEmpty(apartmentId: string, nights: string[], actor: Actor): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const name = await apartmentNameOf(tx, apartmentId)
    const { count } = await tx.dayCheck.deleteMany({ where: { apartmentId, night: { in: nights.filter(isDayKey) } } })
    if (count > 0) await writeHistory(tx, actor, `Poništeno „nije rezervisano“: ${name}, ${nightsList(nights)}`, { apartmentId })
  })
}

// --- Closed dates ----------------------------------------------------------------

/** Closes nights for everybody: repairs, private use. Our calendar tells the platforms too. */
export async function closeNights(apartmentId: string, range: Range, reason: string | null, actor: Actor): Promise<void> {
  assertRange(range.from, range.to)
  await prisma.$transaction(async (tx) => {
    await lockApartment(tx, apartmentId)
    const name = await apartmentNameOf(tx, apartmentId)
    await assertFree(tx, apartmentId, range)
    const note = text(reason, 200)
    await tx.blockedDate.create({ data: { apartmentId, startDate: atNoon(range.from), endDate: atNoon(range.to), reason: note } })
    await writeHistory(tx, actor, `Zatvoreno: ${name}, ${stayTextWithYear(range.from, range.to)}${note ? ` Razlog: ${note}.` : ''}`, { apartmentId })
  })
}

export async function openNights(id: string, actor: Actor): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const block = await tx.blockedDate.findUnique({ where: { id }, include: { apartment: { select: { name: true } } } })
    if (!block) return
    await tx.blockedDate.delete({ where: { id } })
    await writeHistory(tx, actor, `Ponovo otvoreno: ${block.apartment.name}, ${stayTextWithYear(dayKey(block.startDate), dayKey(block.endDate))}`, { apartmentId: block.apartmentId })
  })
}

const nightsList = (nights: string[]) =>
  toRanges(nights).map(({ from, to }) => `${nightsText(from, to)} ${from.slice(0, 4)}.`).join(', ')

// --- Settings of the report ------------------------------------------------------

export async function getReportSettings(): Promise<ReportSettings> {
  return (await prisma.reportSettings.findUnique({ where: { id: 'main' } })) ??
    prisma.reportSettings.create({ data: { id: 'main' } })
}

const SETTING_LABELS = {
  bookingRate: 'provizija Bookinga (%)', airbnbRate: 'provizija Airbnba (%)', otherRate: 'provizija ostalih platformi (%)',
  partnerName: 'ime partnera', partnerRate: 'dogovoreni dio (%)', trackFrom: 'početak evidencije', reminderOn: 'podsjetnik mailom',
} as const
/** Changed and shown only on the settlement page */
const SETTLEMENT_SETTINGS: string[] = ['bookingRate', 'airbnbRate', 'otherRate', 'partnerName', 'partnerRate'] satisfies (keyof typeof SETTING_LABELS)[]
export type ReportSettingsInput = Partial<Pick<ReportSettings, keyof typeof SETTING_LABELS>>

/** Rates decide how much money goes to whom, so every change of them is in the history too. */
export async function saveReportSettings(input: ReportSettingsInput, actor: Actor): Promise<ReportSettings> {
  for (const key of ['bookingRate', 'airbnbRate', 'otherRate', 'partnerRate'] as const) {
    const value = input[key]
    if (value !== undefined && !(value >= 0 && value <= 50)) throw new RecordError('Procenat mora biti između 0 i 50.')
  }
  if (input.trackFrom !== undefined && !isDayKey(input.trackFrom)) throw new RecordError('Datum početka evidencije nije ispravan.')
  const before = await getReportSettings()
  const keys = (Object.keys(SETTING_LABELS) as (keyof typeof SETTING_LABELS)[])
    .filter((key) => input[key] !== undefined && input[key] !== before[key])
  if (keys.length === 0) return before
  return prisma.$transaction(async (tx) => {
    const saved = await tx.reportSettings.update({ where: { id: 'main' }, data: Object.fromEntries(keys.map((key) => [key, input[key]])) })
    const show = (value: string | number | boolean) =>
      typeof value === 'boolean' ? (value ? 'da' : 'ne') : typeof value === 'number' ? String(value).replace('.', ',') : value || 'prazno'
    for (const [start, own] of [
      ['Postavke: ', keys.filter((key) => !SETTLEMENT_SETTINGS.includes(key))], [SETTLEMENT_LINE, keys.filter((key) => SETTLEMENT_SETTINGS.includes(key))],
    ] as const) {
      if (own.length > 0) await writeHistory(tx, actor, `${start}${own.map((key) => `${SETTING_LABELS[key]} ${show(before[key])} → ${show(saved[key])}`).join('; ')}.`)
    }
    return saved
  })
}
