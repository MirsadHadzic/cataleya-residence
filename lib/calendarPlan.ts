// lib/calendarPlan.ts
// Decides what a platform's calendar means for our records. Pure logic, no database: it gets
// the events of one calendar link and the stays we already have, and returns what to change.
//
// Facts about these calendars that the rules below handle:
// - Booking.com writes the same text ("CLOSED - Not available") for a reservation and for
//   closed dates. When an event has exactly the dates of a stay we already have, and the
//   platform had read those dates from our calendar before, it is our own stay coming back.
//   If the platform did not know about them, the host closed the dates by hand or two guests
//   booked the same nights, and only the host can tell: we ask instead of guessing.
// - Airbnb and Vrbo mark reservations as "Reserved"; everything else there is a closed date.
// - Some platforms give a reservation a new UID on every export, and list a stay that is in
//   progress only from today on, or not at all.
// - Calendars sometimes come back empty by mistake, so nothing is cancelled the first time
//   it goes missing, and a stay that has already started is only marked: the host decides.
import type { CalendarEvent } from '@/lib/ical'
import type { Range } from '@/lib/ledger'

/** SAME_DATES: waiting for the host's answer. CLOSED_BY_US: the host closed these dates. */
export type SyncNote = 'SAME_DATES' | 'CLOSED_BY_US'

export interface KnownStay extends Range {
  id: string
  uid: string | null
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED'
  note: SyncNote | null
  missingSince: Date | null
}

export type SyncAction =
  /** New reservation; with a note it is saved but does not count as one */
  | { type: 'CREATE'; event: CalendarEvent; note: SyncNote | null }
  /** Still in the calendar (the UID may be new) */
  | { type: 'SEEN'; id: string; uid: string }
  /** New dates, or a closed date that turned out to be a reservation (note: null) */
  | { type: 'MOVE'; id: string; event: CalendarEvent; note: SyncNote | null }
  /** Cancelled because it was missing, and now it is back */
  | { type: 'REVIVE'; id: string; event: CalendarEvent }
  /** Gone for the first time; for a stay that has started this is as far as it goes */
  | { type: 'MISSING'; id: string }
  /** Still gone: the guest cancelled */
  | { type: 'CANCEL'; id: string }
  /** The dates closed by the host are open again: the placeholder row can go */
  | { type: 'FORGET'; id: string }

export interface OtherStay extends Range {
  /** The platform read our calendar after this stay was saved, so it knows the dates are taken */
  sent: boolean
}

export interface SyncInput {
  /** Key from lib/channels.ts */
  channel: string
  events: CalendarEvent[]
  /** Everything saved from this calendar link */
  known: KnownStay[]
  /** The same apartment from everywhere else: confirmed stays, and dates blocked in the admin */
  otherStays: OtherStay[]
  today: string
  /** Events that ended on or before this day are too old to matter */
  since: string
  now: Date
}

/** Platforms whose calendars say which events are reservations */
export const CLEAR_ABOUT_RESERVATIONS: ReadonlySet<string> = new Set(['AIRBNB', 'VRBO'])

/** How long a reservation has to stay away before it counts as cancelled */
export const MISSING_LIMIT_MS = 10 * 60 * 1000

/** Counts as something the platform should still be showing */
const isAlive = (stay: KnownStay) => stay.status === 'CONFIRMED' || Boolean(stay.note)

export function isReservation(channel: string, event: CalendarEvent): boolean {
  return CLEAR_ABOUT_RESERVATIONS.has(channel) ? /^\s*reserved/i.test(event.summary) : true
}

/**
 * The stays an event covers when it has exactly their dates: one stay, or a few one right
 * after another. The first may be in progress, listed by the platform only from today on.
 */
function staysBehind(event: Range, stays: OtherStay[], today: string): OtherStay[] | null {
  const found: OtherStay[] = []
  let day = event.from
  while (day < event.to) {
    const next =
      stays.find((stay) => stay.from === day) ??
      (day === event.from && day <= today
        ? stays.find((stay) => stay.from < day && day < stay.to)
        : undefined)
    if (!next) return null
    found.push(next)
    day = next.to
  }
  return day === event.to ? found : null
}

export function planSync(input: SyncInput): SyncAction[] {
  const { channel, known, today } = input
  const actions: SyncAction[] = []
  const matched = new Set<string>()

  const events = input.events
    .filter((event) => isReservation(channel, event) && event.end > input.since)
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0))

  const noteFor = (event: CalendarEvent): SyncNote | null => {
    if (CLEAR_ABOUT_RESERVATIONS.has(channel)) return null
    const behind = staysBehind({ from: event.start, to: event.end }, input.otherStays, today)
    if (!behind) return null
    return behind.every((stay) => stay.sent) ? 'CLOSED_BY_US' : 'SAME_DATES'
  }

  // In progress, and the platform lists only the remaining nights.
  const isRestOf = (event: CalendarEvent, stay: KnownStay) =>
    stay.from < event.start && event.start <= today && event.end === stay.to

  const find = (event: CalendarEvent): KnownStay | undefined => {
    const free = known.filter((stay) => !matched.has(stay.id))
    return (
      free.find((stay) => stay.uid === event.uid) ??
      free.find((stay) => isAlive(stay) && stay.from === event.start && stay.to === event.end) ??
      free.find((stay) => isAlive(stay) && isRestOf(event, stay))
    )
  }

  for (const event of events) {
    const stay = find(event)
    if (!stay) {
      actions.push({ type: 'CREATE', event, note: noteFor(event) })
      continue
    }
    matched.add(stay.id)
    const cancelledBySync = stay.status === 'CANCELLED' && !stay.note && stay.missingSince
    const sameDates = (stay.from === event.start && stay.to === event.end) || isRestOf(event, stay)
    // The stay behind an open question is gone, so the question has an answer: a new guest.
    const answered = stay.note === 'SAME_DATES' && !noteFor(event)
    if (cancelledBySync) actions.push({ type: 'REVIVE', id: stay.id, event })
    else if (sameDates && !answered) actions.push({ type: 'SEEN', id: stay.id, uid: event.uid })
    else actions.push({ type: 'MOVE', id: stay.id, event, note: stay.note ? noteFor(event) : null })
  }

  for (const stay of known) {
    // Stays that are over leave the calendar by themselves.
    if (matched.has(stay.id) || !isAlive(stay) || stay.to <= today) continue
    if (!stay.missingSince) {
      actions.push({ type: 'MISSING', id: stay.id })
      continue
    }
    const started = stay.from <= today
    const goneFor = input.now.getTime() - stay.missingSince.getTime()
    if (!started && goneFor >= MISSING_LIMIT_MS)
      actions.push({ type: stay.note ? 'FORGET' : 'CANCEL', id: stay.id })
  }
  return actions
}

/** Airbnb writes the reservation link into the description; the last part is the code. */
export function referenceOf(event: CalendarEvent): string | null {
  return event.description.match(/reservations\/details\/([A-Z0-9]{6,})/i)?.[1]?.toUpperCase() ?? null
}

/** Vrbo writes "Reserved - Emily"; other platforms give no name. */
export function guestOf(event: CalendarEvent): string | null {
  return event.summary.match(/^\s*reserved\s*-\s*(.+)$/i)?.[1]?.trim() || null
}
