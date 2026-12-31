import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildOutlook, type OutlookStay } from '@/lib/outlook'

const stay = (from: string, to: string, values: Partial<OutlookStay> = {}): OutlookStay => ({
  apartmentId: '1', from, to, bookedOn: null, total: 100, ...values,
})
const base = { today: '2027-01-10', days: 14, apartmentIds: ['1'], blocks: [] }

test('booked and free nights from tonight on', () => {
  const outlook = buildOutlook({
    ...base,
    stays: [
      stay('2027-01-08', '2027-01-12', { total: 400 }), // two nights are left
      stay('2027-01-14', '2027-01-16', { total: 200, bookedOn: '2027-01-09' }),
      stay('2027-01-24', '2027-01-26', { bookedOn: '2027-01-04' }),
      stay('2027-01-01', '2027-01-05', { bookedOn: '2027-01-09' }), // over
    ],
  })
  assert.equal(outlook.nights, 4)
  assert.equal(outlook.available, 14)
  assert.equal(outlook.revenue, 400)
  assert.deepEqual(outlook.free, [
    { apartmentId: '1', from: '2027-01-12', to: '2027-01-14', nights: 2, orphan: true },
    { apartmentId: '1', from: '2027-01-16', to: '2027-01-24', nights: 8, orphan: false },
  ])
  assert.deepEqual(outlook.lastWeek, { stays: 2, nights: 4, revenue: 300 })
})

test('a short gap next to a blocked date or at tonight is not an orphan', () => {
  const outlook = buildOutlook({
    ...base, days: 7, blocks: [{ apartmentId: '1', from: '2027-01-14', to: '2027-01-17' }],
    stays: [stay('2027-01-11', '2027-01-13')],
  })
  assert.deepEqual(outlook.free.map((f) => [f.from, f.nights, f.orphan]), [['2027-01-10', 1, false], ['2027-01-13', 1, false]])
  assert.equal(outlook.available, 4)
})

test('without apartments there is nothing to divide', () => {
  assert.equal(buildOutlook({ ...base, apartmentIds: [], stays: [] }).occupancy, 0)
})
