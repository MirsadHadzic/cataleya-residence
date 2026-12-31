import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { AdminData, AdminStay } from '@/lib/adminData'
import { aheadIn, comparisonFor, doneIn, readPeriod } from '@/lib/analyticsView'

const stay = (from: string, to: string, total: number) => ({
  id: from, apartmentId: '1', from, to, total, channel: 'PHONE', foundVia: null, bookedOn: null, commission: null, country: null, partnerShare: null,
}) as unknown as AdminStay
const data = {
  today: '2027-03-11', apartments: [{ id: '1', name: 'Cataleya 1', pricePerNight: 90 }], cancelled: [], blocks: [],
  rates: { booking: 15, airbnb: 15.5, other: 15, partner: 0 },
  stays: [stay('2027-01-10', '2027-01-12', 200), stay('2027-02-05', '2027-02-08', 300), stay('2027-02-20', '2027-02-22', 200), stay('2027-03-09', '2027-03-13', 400), stay('2027-03-20', '2027-03-21', 90)],
} as unknown as AdminData

test('periods from the address of the page', () => {
  assert.deepEqual(readPeriod({}, data.today), { kind: 'year', year: '2027', name: 'u 2027.', from: '2027-01-01', to: '2028-01-01' })
  assert.deepEqual(readPeriod({ period: '2027-02' }, data.today), { kind: 'month', year: '2027', name: 'februar 2027.', from: '2027-02-01', to: '2027-03-01' })
  assert.deepEqual(readPeriod({ period: 'custom', from: '2027-02-10', to: '2027-02-01' }, data.today), { kind: 'custom', year: '2027', name: 'u izabranom periodu', from: '2027-02-10', to: '2027-03-12' })
  assert.equal(readPeriod({ period: '<script>' }, data.today).kind, 'year')
})

test('only nights until yesterday are earned, the rest is still ahead', () => {
  const march = readPeriod({ period: '2027-03' }, data.today)
  assert.deepEqual([doneIn(data, march).revenue, aheadIn(data, march)?.revenue], [200, 290])
  const february = readPeriod({ period: '2027-02' }, data.today)
  assert.deepEqual([doneIn(data, february).revenue, aheadIn(data, february)], [500, null])
  const june = readPeriod({ period: '2027-06' }, data.today)
  assert.deepEqual([doneIn(data, june).available, aheadIn(data, june)?.available], [0, 30])
})

test('a running month is compared with the same days of the month before', () => {
  const march = comparisonFor(data, readPeriod({ period: '2027-03' }, data.today))
  assert.deepEqual([march?.report.revenue, march?.report.available, march?.text], [300, 10, 'prema istim danima prošlog mjeseca'])
  const february = comparisonFor(data, readPeriod({ period: '2027-02' }, data.today))
  assert.equal(february, null, 'the record starts in the middle of January')
  assert.equal(comparisonFor(data, readPeriod({}, data.today)), null)
})
