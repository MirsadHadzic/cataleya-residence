import assert from 'node:assert/strict'
import { test } from 'node:test'
import { channelIsLocked, channelOf, foundViaOfVisit, isFromPlatform } from '@/lib/channels'
import { countryList, countryName, countryOfPhone } from '@/lib/countries'

test('country from the phone number', () => {
  const cases: [string | null, string | null][] = [
    ['+387 61 123 456', 'BA'], ['061/123-456', 'BA'], ['033 123 456', 'BA'], ['+385 91 123 4567', 'HR'], ['0049 170 1234567', 'DE'],
    ['+90 532 123 45 67', 'TR'], ['+966 50 123 4567', 'SA'], ['+1 212 555 0100', 'US'], ['+999 12345678', null], ['12345', null], [null, null],
  ]
  for (const [phone, country] of cases) assert.equal(countryOfPhone(phone), country, String(phone))
})

test('country names', () => {
  assert.deepEqual(['BA', 'DE', 'TR', 'SA', 'GB', null].map(countryName), ['BiH', 'Njemačka', 'Turska', 'Saudijska Arabija', 'Velika Britanija', 'Nije upisano'])
  assert.ok(countryList().length > 70)
  assert.ok(countryList().every(({ code, name }) => /^[A-Z]{2}$/.test(code) && name.length > 2))
})

test('where a visitor of the site came from', () => {
  const cases: [string | null, string | null, string | null][] = [
    ['www.google.com', null, 'GOOGLE'], ['l.instagram.com', null, 'INSTAGRAM'], [null, 'ig', 'INSTAGRAM'], ['m.facebook.com', null, 'FACEBOOK'],
    ['www.booking.com', null, 'BOOKING'], [null, 'google', 'GOOGLE'], [null, null, null], ['klix.ba', null, null],
  ]
  for (const [referrer, utmSource, expected] of cases) assert.equal(foundViaOfVisit({ referrer, utmSource }), expected, `${referrer} ${utmSource}`)
})

test('what the system recorded is locked', () => {
  const manual = { source: 'MANUAL', externalUid: null, verifiedAt: null }
  assert.equal(channelIsLocked(manual), false)
  assert.equal(channelIsLocked({ ...manual, source: 'WEBSITE' }), true)
  assert.equal(isFromPlatform({ ...manual, externalUid: 'x' }), true)
  assert.equal(channelIsLocked({ ...manual, verifiedAt: new Date() }), true)
  // Reservations from before the channels existed
  assert.equal(channelOf({ channel: null, source: 'WEBSITE' }).key, 'WEB')
  assert.equal(channelOf({ channel: null, source: 'MANUAL' }).key, 'OTHER_DIRECT')
})
