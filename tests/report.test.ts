import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildReport, type ReportStay } from '@/lib/report'

const stay = (values: Partial<ReportStay>): ReportStay => ({
  id: 'x', apartmentId: '1', channel: 'BOOKING', foundVia: null, bookedOn: null, from: '2027-01-05', to: '2027-01-08',
  total: 300, commission: null, country: null, partnerShare: null, ...values,
})
const rates = { booking: 15, airbnb: 15.5, other: 15, partner: 5 }
const january = { from: '2027-01-01', to: '2027-02-01' }
const december = { from: '2026-12-01', to: '2027-01-01' }
const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`)

test('a stay over New Year is split by nights, and the months add up', () => {
  const stays = [stay({ from: '2026-12-30', to: '2027-01-02', total: 300 })]
  const input = { stays, blocks: [], cancelled: [], apartmentIds: ['1'], rates }
  near(buildReport({ ...input, ...december }).revenue, 200)
  near(buildReport({ ...input, ...january }).revenue, 100)
  assert.equal(buildReport({ ...input, ...december }).nights, 2)
  assert.equal(buildReport({ ...input, ...january }).nights, 1)
})

test('commission: exact when the platform reported it, otherwise from the rate', () => {
  const report = buildReport({
    ...january, blocks: [], cancelled: [], apartmentIds: ['1'], rates,
    stays: [
      stay({ id: 'exact', commission: 39 }),
      stay({ id: 'rate', from: '2027-01-08', to: '2027-01-09', total: 100, channel: 'AIRBNB' }),
      stay({ id: 'direct', from: '2027-01-10', to: '2027-01-12', total: 160, channel: 'PHONE', commission: 999 }),
    ],
  })
  near(report.commission, 39 + 15.5)
  assert.ok(report.commissionEstimated)
  near(report.revenue, 560)
  near(report.directRevenue, 160)
  near(report.partnerAmount, 8)
  near(report.net, 560 - 54.5 - 8)
  assert.deepEqual(report.bySource.map((row) => row.channel), ['BOOKING', 'PHONE', 'AIRBNB'])
  near(report.bySource.reduce((sum, row) => sum + row.share, 0), 1)
  near(Object.values(report.byGroup).reduce((sum, value) => sum + value, 0), report.revenue)
})

test('direct stays that are not part of the deal do not count for the partner', () => {
  const report = buildReport({
    ...january, blocks: [], cancelled: [], apartmentIds: ['1'], rates,
    stays: [
      stay({ id: 'a', channel: 'INSTAGRAM', total: 200 }),
      stay({ id: 'b', channel: 'RETURNING', total: 100, from: '2027-01-10', to: '2027-01-11', partnerShare: false }),
    ],
  })
  near(report.directRevenue, 300)
  near(report.partnerBase, 200)
  near(report.partnerAmount, 10)
})

test('a stay without a price is never guessed', () => {
  const report = buildReport({
    ...january, blocks: [], cancelled: [], apartmentIds: ['1'], rates,
    stays: [stay({ id: 'priced', total: 300 }), stay({ id: 'unknown', from: '2027-01-10', to: '2027-01-20', total: null })],
  })
  assert.deepEqual(report.missingPrice, ['unknown'])
  near(report.revenue, 300)
  assert.equal(report.nights, 13)
  near(report.nightPrice, 100)
})

test('blocked nights cannot be sold, and one apartment can be shown alone', () => {
  const input = {
    ...january, rates, cancelled: [],
    stays: [stay({ id: 'one' }), stay({ id: 'two', apartmentId: '2', channel: 'WHATSAPP', country: 'DE' })],
    blocks: [{ apartmentId: '1', from: '2027-01-20', to: '2027-02-10' }],
  }
  const both = buildReport({ ...input, apartmentIds: ['1', '2'] })
  assert.equal(both.available, 62 - 12)
  near(both.occupancy, 6 / 50)
  near(both.directShare, 0.5)
  const first = buildReport({ ...input, apartmentIds: ['1'] })
  assert.equal(first.available, 19)
  near(first.revenue, 300)
  assert.deepEqual(first.byCountry, [])
  assert.deepEqual(both.byCountry, [{ country: 'DE', stays: 1, nights: 3, revenue: 300, averageStay: 3, nightPrice: 100, leadDays: null }])
})

test('an empty period has no divisions by zero', () => {
  const report = buildReport({ ...january, stays: [], blocks: [], cancelled: [], apartmentIds: [], rates })
  assert.deepEqual(
    [report.occupancy, report.nightPrice, report.perAvailableNight, report.directShare, report.net, report.averageStay, report.leadDays],
    [0, 0, 0, 0, 0, 0, null]
  )
})

test('days, weekdays, sources and the total are the same money', () => {
  const report = buildReport({
    ...january, cancelled: [], apartmentIds: ['1', '2'], rates,
    blocks: [{ apartmentId: '1', from: '2027-01-04', to: '2027-01-06' }],
    stays: [
      stay({ id: 'a', from: '2026-12-30', to: '2027-01-03', total: 400 }),
      stay({ id: 'b', channel: 'PHONE' }),
      stay({ id: 'c', apartmentId: '2', channel: 'AIRBNB', from: '2027-01-30', to: '2027-02-04', total: 500 }),
    ],
  })
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
  near(sum(report.byDay.map((d) => d.revenue)), report.revenue)
  near(sum(report.byWeekday.map((d) => d.nights)), report.nights)
  near(sum(report.bySource.map((d) => d.revenue)), report.revenue)
  near(report.revenue, 200 + 300 + 200)
  assert.equal(report.byDay.length, 31)
  // 4 January is blocked; 5 January is blocked too, but a guest is there, so it was sold.
  assert.deepEqual(report.byDay.slice(3, 5).map((d) => [d.day, d.nights, d.available]), [['2027-01-04', 0, 1], ['2027-01-05', 1, 2]])
  assert.equal(report.available, 61)
  near(report.perAvailableNight, 700 / 61)
  // 1 January 2027 is a Friday
  assert.deepEqual(report.byWeekday.map((d) => d.nights), [0, 1, 1, 1, 1, 2, 1])
})

test('length of stay, how early guests book and cancellations go to the month of arrival', () => {
  const report = buildReport({
    ...january, blocks: [], apartmentIds: ['1'], rates,
    stays: [
      stay({ id: 'before', from: '2026-12-30', to: '2027-01-02', bookedOn: '2026-10-01', country: 'TR' }),
      stay({ id: 'a', from: '2027-01-05', to: '2027-01-08', bookedOn: '2027-01-03', country: 'DE' }),
      stay({ id: 'b', from: '2027-01-10', to: '2027-01-17', bookedOn: '2026-12-01', country: 'DE' }),
      stay({ id: 'c', from: '2027-01-20', to: '2027-01-21' }),
    ],
    cancelled: [
      { apartmentId: '1', channel: 'BOOKING', from: '2027-01-25', to: '2027-01-27' },
      { apartmentId: '1', channel: 'BOOKING', from: '2027-02-25', to: '2027-02-27' },
      { apartmentId: '9', channel: 'BOOKING', from: '2027-01-25', to: '2027-01-27' },
    ],
  })
  near(report.averageStay, 11 / 3)
  assert.equal(report.leadDays, (2 + 40) / 2)
  assert.equal(report.cancelled, 1)
  near(report.cancelledShare, 1 / 4)
  assert.equal(report.bySource[0].cancelled, 1)
  assert.deepEqual(report.stayLengths.map((b) => b.count), [1, 0, 1, 0, 0, 1])
  assert.deepEqual(report.leadTimes.map((b) => b.count), [1, 0, 0, 0, 1, 0])
  assert.deepEqual(report.byCountry.map((c) => [c.country, c.nights, c.averageStay, c.leadDays]), [['DE', 10, 5, 21], ['TR', 1, 0, null]])
})

test('guests who saw us on Booking and then called', () => {
  const report = buildReport({
    ...january, blocks: [], cancelled: [], apartmentIds: ['1'], rates,
    stays: [
      stay({ id: 'a', channel: 'PHONE', foundVia: 'BOOKING', total: 300 }),
      stay({ id: 'b', channel: 'PHONE', foundVia: 'GOOGLE', total: 200, from: '2027-01-10', to: '2027-01-12' }),
      stay({ id: 'c', channel: 'WHATSAPP', total: 90, from: '2027-01-12', to: '2027-01-13' }),
      stay({ id: 'd', channel: 'BOOKING', total: 100, from: '2027-01-14', to: '2027-01-15' }),
    ],
  })
  assert.deepEqual(report.diverted, { stays: 1, nights: 3, revenue: 300 })
  assert.deepEqual(report.byFound.map((f) => [f.foundVia, f.revenue]), [['BOOKING', 300], ['GOOGLE', 200], [null, 90]])
  assert.deepEqual(report.bySource.map((s) => [s.channel, s.netPerNight]), [['PHONE', 100], ['BOOKING', 85], ['WHATSAPP', 90]])
})

test('guests by origin: how long they stay and what they pay, by source, place and country', () => {
  const report = buildReport({
    ...january, blocks: [], cancelled: [], apartmentIds: ['1'], rates,
    stays: [
      // Arrived in December: nights and money count, the length of the stay belongs to December.
      stay({ id: 'old', channel: 'PHONE', foundVia: 'GOOGLE', country: 'DE', from: '2026-12-30', to: '2027-01-03', total: 400 }),
      stay({ id: 'a', channel: 'PHONE', foundVia: 'GOOGLE', country: 'DE', from: '2027-01-05', to: '2027-01-07', total: 160 }),
      stay({ id: 'b', channel: 'PHONE', foundVia: 'INSTAGRAM', country: 'BA', from: '2027-01-10', to: '2027-01-14', total: null }),
      stay({ id: 'c', channel: 'BOOKING', country: 'DE', from: '2027-01-20', to: '2027-01-23', total: 300 }),
    ],
  })
  near(report.stayPrice, 230)
  near(report.averageStay, 3)
  const phone = report.bySource.find((row) => row.channel === 'PHONE')!
  assert.deepEqual([phone.stays, phone.nights, phone.averageStay, phone.nightPrice], [3, 8, 3, 90])
  const google = report.byFound.find((row) => row.foundVia === 'GOOGLE')!
  assert.deepEqual([google.stays, google.averageStay, google.nightPrice], [2, 2, 90])
  const instagram = report.byFound.find((row) => row.foundVia === 'INSTAGRAM')!
  assert.deepEqual([instagram.averageStay, instagram.nightPrice], [4, 0], 'no price is known')
  const germany = report.byCountry.find((row) => row.country === 'DE')!
  assert.deepEqual([germany.stays, germany.nights, germany.averageStay], [3, 7, 2.5])
  near(germany.nightPrice, 660 / 7)
  for (const row of [...report.bySource, ...report.byFound, ...report.byCountry]) assert.ok(!('priced' in row) && !('lengths' in row))
})
