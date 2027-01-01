import assert from 'node:assert/strict'
import { test } from 'node:test'
import { guestOf, planSync, referenceOf, type KnownStay, type SyncInput } from '@/lib/calendarPlan'
import type { CalendarEvent } from '@/lib/ical'

const event = (start: string, end: string, values: Partial<CalendarEvent> = {}): CalendarEvent => ({
  uid: `uid-${start}`, start, end, summary: 'CLOSED - Not available', description: '', ...values,
})
const known = (values: Partial<KnownStay>): KnownStay => ({
  id: 'k', uid: 'uid-2027-01-20', from: '2027-01-20', to: '2027-01-23', status: 'CONFIRMED', note: null, missingSince: null, ...values,
})
const now = new Date('2027-01-10T10:00:00Z')
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60000)
const plan = (values: Partial<SyncInput>) =>
  planSync({ channel: 'BOOKING', events: [], known: [], otherStays: [], today: '2027-01-10', since: '2027-01-01', now, ...values })
const types = (actions: ReturnType<typeof plan>) => actions.map((a) => a.type)

test('a new Booking reservation is added', () => {
  const e = event('2027-01-20', '2027-01-23')
  assert.deepEqual(plan({ events: [e] }), [{ type: 'CREATE', event: e, note: null }])
})

test('the same calendar read again changes nothing, even when the UID is new every time', () => {
  assert.deepEqual(
    plan({ events: [event('2027-01-20', '2027-01-23', { uid: 'fresh' })], known: [known({})] }),
    [{ type: 'SEEN', id: 'k', uid: 'fresh' }]
  )
})

test('Airbnb: only "Reserved" is a reservation', () => {
  const reserved = event('2027-01-20', '2027-01-23', { summary: 'Reserved' })
  const closed = event('2027-02-01', '2027-02-05', { summary: 'Airbnb (Not available)' })
  assert.deepEqual(plan({ channel: 'AIRBNB', events: [reserved, closed] }), [{ type: 'CREATE', event: reserved, note: null }])
})

test('changed dates move the reservation', () => {
  const e = event('2027-01-20', '2027-01-25')
  assert.deepEqual(plan({ events: [e], known: [known({})] }), [{ type: 'MOVE', id: 'k', event: e, note: null }])
})

test('a guest who is already in the apartment stays one reservation', () => {
  const inProgress = known({ from: '2027-01-08', to: '2027-01-12', uid: 'old' })
  // Booking lists only the remaining nights, with a new UID.
  assert.deepEqual(types(plan({ events: [event('2027-01-10', '2027-01-12')], known: [inProgress] })), ['SEEN'])
  // Or it does not list the stay any more: marked, never cancelled by itself.
  assert.deepEqual(types(plan({ known: [inProgress] })), ['MISSING'])
  assert.deepEqual(plan({ known: [{ ...inProgress, missingSince: minutesAgo(600) }] }), [])
  // Stays that are over just leave the calendar.
  assert.deepEqual(plan({ known: [known({ from: '2027-01-05', to: '2027-01-10' })] }), [])
})

test('a cancellation counts only after the reservation stayed away for a while', () => {
  assert.deepEqual(types(plan({ known: [known({})] })), ['MISSING'])
  assert.deepEqual(plan({ known: [known({ missingSince: minutesAgo(3) })] }), [])
  assert.deepEqual(types(plan({ known: [known({ missingSince: minutesAgo(11) })] })), ['CANCEL'])
  const back = known({ status: 'CANCELLED', missingSince: minutesAgo(60) })
  assert.deepEqual(types(plan({ events: [event('2027-01-20', '2027-01-23')], known: [back] })), ['REVIVE'])
})

test('Booking shows the dates of our direct booking', () => {
  const e = event('2027-01-20', '2027-01-23')
  const direct = { from: '2027-01-20', to: '2027-01-23' }
  // It read them from our calendar: nothing to ask.
  assert.deepEqual(plan({ events: [e], otherStays: [{ ...direct, sent: true }] }), [{ type: 'CREATE', event: e, note: 'CLOSED_BY_US' }])
  // It did not know about them: the host has to say who closed them.
  assert.deepEqual(plan({ events: [e], otherStays: [{ ...direct, sent: false }] }), [{ type: 'CREATE', event: e, note: 'SAME_DATES' }])
  // Two stays one after another, closed as one block.
  const block = event('2027-01-20', '2027-01-26')
  assert.deepEqual(
    plan({ events: [block], otherStays: [{ ...direct, sent: true }, { from: '2027-01-23', to: '2027-01-26', sent: false }] }),
    [{ type: 'CREATE', event: block, note: 'SAME_DATES' }]
  )
  // Different dates are always a reservation, and the overlap is reported elsewhere.
  assert.deepEqual(plan({ events: [event('2027-01-21', '2027-01-24')], otherStays: [{ ...direct, sent: true }] })[0], {
    type: 'CREATE', event: event('2027-01-21', '2027-01-24'), note: null,
  })
  // The direct guest is already here and Booking lists the remaining nights.
  assert.deepEqual(
    plan({ events: [event('2027-01-10', '2027-01-12')], otherStays: [{ from: '2027-01-08', to: '2027-01-12', sent: true }] })
      .map((a) => 'note' in a && a.note), ['CLOSED_BY_US']
  )
})

test('an open question closes by itself when the direct booking is cancelled', () => {
  const e = event('2027-01-20', '2027-01-23')
  assert.deepEqual(plan({ events: [e], known: [known({ status: 'CANCELLED', note: 'SAME_DATES' })] }), [
    { type: 'MOVE', id: 'k', event: e, note: null },
  ])
  // The host's answer is remembered.
  assert.deepEqual(types(plan({ events: [e], known: [known({ status: 'CANCELLED', note: 'CLOSED_BY_US' })] })), ['SEEN'])
  // The dates are open again on the platform.
  const reopened = known({ status: 'CANCELLED', note: 'CLOSED_BY_US', missingSince: minutesAgo(30) })
  assert.deepEqual(types(plan({ known: [reopened] })), ['FORGET'])
})

test('stays that ended before the record started are ignored', () => {
  assert.deepEqual(plan({ events: [event('2026-12-20', '2027-01-01')] }), [])
})

test('details hidden in the event', () => {
  const airbnb = event('2027-01-20', '2027-01-23', {
    summary: 'Reserved', description: 'Reservation URL: https://www.airbnb.com/hosting/reservations/details/HMABCD1234\nPhone',
  })
  assert.equal(referenceOf(airbnb), 'HMABCD1234')
  assert.equal(guestOf(airbnb), null)
  assert.equal(guestOf(event('2027-01-20', '2027-01-23', { summary: 'Reserved - Emily' })), 'Emily')
})
