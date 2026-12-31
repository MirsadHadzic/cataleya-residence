import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildAdvice, listText, type AdviceInput } from '@/lib/advice'
import { addDays, eachNight } from '@/lib/dates'
import type { OutlookStay } from '@/lib/outlook'
import { buildReport, weekdayOf, type ReportStay } from '@/lib/report'

const today = '2027-06-01'
const rates = { booking: 15, airbnb: 15.5, other: 15, partner: 0 }
const past = (stays: Partial<ReportStay>[], from = '2027-01-01') =>
  buildReport({
    from, to: today, blocks: [], cancelled: [], apartmentIds: ['1'], rates,
    stays: stays.map((values, index) => ({
      id: String(index), apartmentId: '1', channel: 'BOOKING', foundVia: null, bookedOn: null, from: '2027-02-01', to: '2027-02-02',
      total: 100, commission: null, country: null, partnerShare: null, ...values,
    })),
  })
const none = past([])
const full: OutlookStay = { apartmentId: '1', from: today, to: addDays(today, 200), bookedOn: null, total: null }
const run = (values: Partial<AdviceInput>) =>
  buildAdvice({ today, apartmentIds: ['1'], apartmentName: (id) => `Cataleya ${id}`, stays: [full], blocks: [], recent: none, year: none, ...values })
const ids = (values: Partial<AdviceInput>) => run(values).map((a) => a.id)

test('no data, no advice', () => {
  assert.deepEqual(run({}), [])
})

test('free nights soon', () => {
  const [advice] = run({ stays: [{ ...full, to: addDays(today, 4) }] })
  assert.equal(advice.id, 'FREE_SOON')
  assert.equal(advice.title, 'Do 15. juna slobodno je još 10 noći')
  assert.match(advice.why, /29%.*Cataleya 1 \(10 noći\)/)
})

test('a far week that is nearly full can cost more, and the gap in it is an orphan', () => {
  const gap = addDays(today, 24)
  const stays = [{ ...full, to: gap }, { ...full, from: addDays(gap, 1) }]
  const advice = run({ stays })
  assert.deepEqual(advice.map((a) => a.id), ['NEARLY_FULL', 'ORPHANS'])
  assert.equal(advice[0].title, 'Sedmica od 22. juna je skoro puna')
  assert.match(advice[1].why, /Cataleya 1: 25\. juni/)
})

test('weak nights of the week', () => {
  // Every night is sold except Mondays and Tuesdays.
  const stays = eachNight('2027-01-01', today).filter((n) => weekdayOf(n) > 2).map((from) => ({ from, to: addDays(from, 1) }))
  const advice = run({ recent: past(stays) }).find((a) => a.id === 'WEAK_NIGHTS')
  assert.equal(advice?.title, 'Najslabije noći: ponedjeljak i utorak')
  assert.match(advice!.why, /0%, a ostale noći 100%/)
  // A few weeks are not enough to say anything.
  assert.deepEqual(ids({ recent: past(stays, '2027-03-01') }), [])
})

test('where to advertise', () => {
  const stays = (country: string, nights: number, foundVia: string | null) => Array.from({ length: 6 }, (_, i) => {
    const from = addDays('2027-02-01', i * 10 + (country === 'DE' ? 0 : 5))
    return { from, to: addDays(from, nights), bookedOn: addDays(from, -24), country, foundVia, channel: 'PHONE', total: 100 * nights }
  })
  const year = past([...stays('DE', 4, 'INSTAGRAM'), ...stays('HR', 2, 'GOOGLE')])
  const advice = run({ year })
  assert.deepEqual(advice.map((a) => a.id), ['LONG_STAYS', 'BEST_SOURCE'])
  assert.equal(advice[0].title, 'Njemačka: gosti ostaju najduže')
  assert.match(advice[0].why, /4,0 noći, a svi gosti 3,0\. Rezervišu oko 24 dana/)
  assert.match(advice[1].title, /Instagram/)
  // Without answers there is nothing to compare, so the host is asked to ask.
  assert.ok(ids({ year: past(stays('DE', 4, null)) }).includes('UNKNOWN_SOURCE'))
})

test('what a direct night leaves, and cancellations', () => {
  const nights = (channel: string, start: string) => Array.from({ length: 12 }, (_, i) => {
    const from = addDays(start, i * 2)
    return { channel, from, to: addDays(from, 2), total: 200, foundVia: 'RETURNING' }
  })
  const year = past([...nights('BOOKING', '2027-02-01'), ...nights('PHONE', '2027-03-01')])
  const advice = run({ year }).find((a) => a.id === 'DIRECT_VALUE')
  assert.equal(advice?.title, 'Direktna noć ostavlja 15 € više od Bookinga')
  year.bySource.find((row) => row.channel === 'BOOKING')!.cancelled = 3
  assert.match(run({ year }).find((a) => a.id === 'CANCELLATIONS')!.title, /Booking: otkazano 20%/)
})

test('lists in Bosnian', () => {
  assert.equal(listText(['petak']), 'petak')
  assert.equal(listText(['petak', 'subota', 'nedjelja']), 'petak, subota i nedjelja')
})
