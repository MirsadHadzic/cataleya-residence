// lib/reportMatch.ts
// Compares a platform's report with our reservations and says what to do with every row.
// Pure logic, no database: the host sees the result as a preview and only then saves it.
//
// The report is the final truth about a platform. Its calendar cannot tell a reservation
// from dates the host closed, so stays that the report does not know are listed as well.
import type { Range } from '@/lib/ledger'
import type { ReportedStay } from '@/lib/platformReport'

export interface SavedStay extends Range {
  id: string
  apartmentId: string
  channel: string
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED'
  reference: string | null
}

export type ImportStep =
  /** We have it: fill in the price, commission, guest, country and dates from the report */
  | { type: 'FILL'; row: ReportedStay; stayId: string; datesChanged: boolean; revive: boolean }
  /** We do not have it, and the nights are free */
  | { type: 'ADD'; row: ReportedStay; apartmentId: string }
  /** The guest cancelled or did not come, and we still count the stay */
  | { type: 'CANCEL'; row: ReportedStay; stayId: string }
  /** We do not have it, but another reservation already holds some of these nights */
  | { type: 'CLASH'; row: ReportedStay; apartmentId: string; stayId: string }
  /** The host has to say which apartment this property name means */
  | { type: 'ASK_APARTMENT'; row: ReportedStay }
  /** Cancelled, and not in our records either */
  | { type: 'SKIP'; row: ReportedStay }

export interface ImportPlan {
  steps: ImportStep[]
  /** Confirmed stays of this platform in the same period that the report does not mention */
  notInReport: string[]
}

export interface ImportInput {
  channel: string
  rows: ReportedStay[]
  saved: SavedStay[]
  /** Apartment for a property name from the report; null when it is not known yet */
  apartmentFor: (property: string | null) => string | null
}

const overlap = (a: Range, b: Range) => a.from < b.to && b.from < a.to

export function planImport({ channel, rows, saved, apartmentFor }: ImportInput): ImportPlan {
  const used = new Set<string>()
  const steps: ImportStep[] = []
  const ours = saved.filter((stay) => stay.channel === channel)

  const find = (row: ReportedStay, apartmentId: string | null): SavedStay | undefined => {
    const free = ours.filter((stay) => !used.has(stay.id))
    const byReference = row.reference && free.find((stay) => stay.reference === row.reference)
    if (byReference) return byReference
    const near = free.filter((stay) =>
      (!apartmentId || stay.apartmentId === apartmentId) &&
      // A different number means a different reservation, whatever the dates say.
      !(stay.reference && row.reference))
    const sameDates = near.filter((stay) => stay.from === row.from && stay.to === row.to)
    if (sameDates.length === 1 || (sameDates.length > 1 && apartmentId)) return sameDates[0]
    // The calendar was read in the middle of the stay, or the stay was changed later.
    const similar = near.filter((stay) =>
      stay.status === 'CONFIRMED' && overlap(stay, row) && (stay.from === row.from || stay.to === row.to))
    return similar.length === 1 ? similar[0] : undefined
  }

  // Exact matches first, so that a similar stay never takes another row's reservation.
  const exact = (row: ReportedStay) =>
    ours.some((stay) => (row.reference && stay.reference === row.reference) || (stay.from === row.from && stay.to === row.to))
  const ordered = [...rows].sort((a, b) => Number(exact(b)) - Number(exact(a)))

  for (const row of ordered) {
    const apartmentId = apartmentFor(row.property)
    const stay = find(row, apartmentId)
    if (stay) {
      used.add(stay.id)
      if (!row.cancelled) {
        steps.push({
          type: 'FILL', row, stayId: stay.id,
          datesChanged: stay.from !== row.from || stay.to !== row.to,
          revive: stay.status !== 'CONFIRMED',
        })
      } else if (stay.status === 'CANCELLED') steps.push({ type: 'SKIP', row })
      else steps.push({ type: 'CANCEL', row, stayId: stay.id })
      continue
    }
    if (row.cancelled) {
      steps.push({ type: 'SKIP', row })
      continue
    }
    if (!apartmentId) {
      steps.push({ type: 'ASK_APARTMENT', row })
      continue
    }
    const clash = saved.find((other) =>
      other.apartmentId === apartmentId && other.status === 'CONFIRMED' && overlap(other, row))
    steps.push(clash
      ? { type: 'CLASH', row, apartmentId, stayId: clash.id }
      : { type: 'ADD', row, apartmentId })
  }

  // Reports list stays by departure day, so only stays that ended in the same span count.
  const ends = rows.map((row) => row.to).sort()
  const apartments = new Set(rows.map((row) => apartmentFor(row.property)).filter(Boolean))
  const notInReport = ours
    .filter((stay) =>
      stay.status === 'CONFIRMED' && !used.has(stay.id) && apartments.has(stay.apartmentId) &&
      ends.length > 0 && stay.to >= ends[0] && stay.to <= ends[ends.length - 1])
    .map((stay) => stay.id)

  return { steps, notInReport }
}
