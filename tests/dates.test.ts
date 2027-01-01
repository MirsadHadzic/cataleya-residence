import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  addDays, addMonths, countBookings, countNights, dayKey, eachNight, isDayKey, longDay, monthName,
  monthRange, nightsOf, nightsText, stayText, todayKey,
} from '@/lib/dates'

test('"today" is the day in Sarajevo, not the day of the server', () => {
  assert.equal(todayKey(new Date('2026-12-31T22:59:00Z')), '2026-12-31')
  assert.equal(todayKey(new Date('2026-12-31T23:00:00Z')), '2027-01-01')
  assert.equal(todayKey(new Date('2027-07-01T21:59:00Z')), '2027-07-01')
  assert.equal(todayKey(new Date('2027-07-01T22:00:00Z')), '2027-07-02')
})

test('nights do not move when the clock changes', () => {
  assert.equal(addDays('2027-03-27', 2), '2027-03-29')
  assert.equal(nightsOf('2027-03-27', '2027-03-29'), 2)
  assert.equal(nightsOf('2027-10-30', '2027-11-01'), 2)
  assert.deepEqual(eachNight('2027-12-30', '2028-01-02'), ['2027-12-30', '2027-12-31', '2028-01-01'])
  assert.deepEqual(eachNight('2027-01-05', '2027-01-05'), [])
  assert.equal(dayKey(new Date('2027-01-05T12:00:00Z')), '2027-01-05')
})

test('only real days are accepted', () => {
  assert.ok(isDayKey('2028-02-29'))
  for (const wrong of ['2027-02-29', '2027-13-01', '5. 1. 2027.', '2027-1-5', null, 20270105]) assert.ok(!isDayKey(wrong))
})

test('months', () => {
  assert.equal(addMonths('2027-12', 1), '2028-01')
  assert.equal(addMonths('2027-01', -1), '2026-12')
  assert.deepEqual(monthRange('2027-12'), { from: '2027-12-01', to: '2028-01-01' })
  assert.equal(monthName('2027-01'), 'januar 2027.')
})

test('Bosnian texts', () => {
  assert.equal(longDay('2026-12-31'), 'četvrtak, 31. decembar 2026.')
  assert.equal(stayText('2027-01-05', '2027-01-08'), '5. do 8. januara')
  assert.equal(stayText('2026-12-30', '2027-01-02'), '30. decembra do 2. januara')
  assert.equal(nightsText('2027-01-05', '2027-01-06'), '5. januar')
  assert.equal(nightsText('2027-01-05', '2027-01-07'), '5. i 6. januar')
  assert.equal(nightsText('2027-01-31', '2027-02-02'), '31. januar i 1. februar')
  assert.equal(nightsText('2027-01-05', '2027-01-08'), '5. do 7. januara')
  assert.deepEqual([1, 2, 5, 11, 21, 22].map(countNights), ['1 noć', '2 noći', '5 noći', '11 noći', '21 noć', '22 noći'])
  assert.deepEqual(
    [1, 3, 5, 12, 21, 24].map(countBookings),
    ['1 rezervacija', '3 rezervacije', '5 rezervacija', '12 rezervacija', '21 rezervacija', '24 rezervacije']
  )
})
