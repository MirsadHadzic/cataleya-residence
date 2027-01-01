import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ReportedStay } from '@/lib/platformReport'
import { planImport, type SavedStay } from '@/lib/reportMatch'

const row = (from: string, to: string, values: Partial<ReportedStay> = {}): ReportedStay => ({
  reference: `r-${from}`, guest: null, country: null, property: 'Cataleya 1', from, to, bookedOn: null, total: 100, commission: 13, cancelled: false, ...values,
})
const saved = (id: string, from: string, to: string, values: Partial<SavedStay> = {}): SavedStay => ({
  id, apartmentId: '1', channel: 'BOOKING', from, to, status: 'CONFIRMED', reference: null, ...values,
})
const apartments: Record<string, string> = { 'Cataleya 1': '1', 'Cataleya 2': '2' }
const run = (rows: ReportedStay[], stays: SavedStay[]) =>
  planImport({ channel: 'BOOKING', rows, saved: stays, apartmentFor: (name) => apartments[name ?? ''] ?? null })
const types = (rows: ReportedStay[], stays: SavedStay[]) => run(rows, stays).steps.map((s) => s.type)

test('a reservation read from the calendar gets its price', () => {
  const r = row('2027-01-05', '2027-01-08')
  assert.deepEqual(run([r], [saved('a', '2027-01-05', '2027-01-08')]), {
    steps: [{ type: 'FILL', row: r, stayId: 'a', datesChanged: false, revive: false }], notInReport: [],
  })
})

test('importing the same file twice changes nothing new', () => {
  const r = row('2027-01-05', '2027-01-08')
  // The number is saved now, and it is stronger than the dates.
  const [step] = run([r], [saved('b', '2027-01-05', '2027-01-08', { reference: 'other' }), saved('a', '2027-01-05', '2027-01-08', { reference: r.reference })]).steps
  assert.ok(step.type === 'FILL' && step.stayId === 'a')
})

test('dates are corrected when the calendar was read in the middle of the stay', () => {
  const [step] = run([row('2027-01-05', '2027-01-10')], [saved('a', '2027-01-07', '2027-01-10')]).steps
  assert.ok(step.type === 'FILL' && step.stayId === 'a' && step.datesChanged)
})

test('an exact match is never taken by a similar row', () => {
  const steps = run(
    [row('2027-01-05', '2027-01-10'), row('2027-01-10', '2027-01-12')],
    [saved('x', '2027-01-10', '2027-01-12'), saved('y', '2027-01-06', '2027-01-10')]
  ).steps
  assert.deepEqual(steps.map((s) => s.type === 'FILL' && [s.row.from, s.stayId]), [['2027-01-10', 'x'], ['2027-01-05', 'y']])
})

test('old seasons are added, cancelled rows are not', () => {
  assert.deepEqual(types([row('2026-07-01', '2026-07-05'), row('2026-08-01', '2026-08-05', { cancelled: true })], []), ['ADD', 'SKIP'])
  assert.deepEqual(types([row('2027-01-05', '2027-01-08', { cancelled: true })], [saved('a', '2027-01-05', '2027-01-08')]), ['CANCEL'])
})

test('nights that belong to somebody else are never overwritten', () => {
  const [step] = run([row('2027-01-05', '2027-01-08')], [saved('phone', '2027-01-07', '2027-01-09', { channel: 'PHONE' })]).steps
  assert.ok(step.type === 'CLASH' && step.stayId === 'phone')
})

test('an unknown property name is asked for, unless the dates say it', () => {
  const unknown = row('2027-01-05', '2027-01-08', { property: 'Apartman na Ilidži' })
  assert.deepEqual(types([unknown], []), ['ASK_APARTMENT'])
  assert.deepEqual(types([unknown], [saved('a', '2027-01-05', '2027-01-08')]), ['FILL'])
  assert.deepEqual(
    types([unknown], [saved('a', '2027-01-05', '2027-01-08'), saved('b', '2027-01-05', '2027-01-08', { apartmentId: '2' })]),
    ['ASK_APARTMENT']
  )
})

test('a closed date that Booking reports as a reservation counts again', () => {
  const [step] = run([row('2027-01-05', '2027-01-08')], [saved('a', '2027-01-05', '2027-01-08', { status: 'CANCELLED' })]).steps
  assert.ok(step.type === 'FILL' && step.revive)
})

test('stays the report does not know are listed', () => {
  const plan = run(
    [row('2027-01-02', '2027-01-04'), row('2027-01-28', '2027-01-31')],
    [
      saved('a', '2027-01-02', '2027-01-04'), saved('b', '2027-01-28', '2027-01-31'),
      saved('closed', '2027-01-10', '2027-01-15'),
      saved('later', '2027-02-10', '2027-02-15'),
      saved('direct', '2027-01-16', '2027-01-18', { channel: 'PHONE' }),
      saved('other-apartment', '2027-01-10', '2027-01-15', { apartmentId: '2' }),
    ]
  )
  assert.deepEqual(plan.notInReport, ['closed'])
})
