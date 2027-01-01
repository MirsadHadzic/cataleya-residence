import assert from 'node:assert/strict'
import { test } from 'node:test'
import { keepKnownColumns, parseReport, parseReportDay, parseTable } from '@/lib/platformReport'

test('Booking.com reservation list', () => {
  const { stays, problems } = parseReport([
    ['Book Number', 'Booked by', 'Guest Name(s)', 'Check-in', 'Check-out', 'Booked on', 'Status', 'Rooms', 'Price', 'Commission %', 'Commission Amount', 'Booker country', 'Unit type'],
    [4187330219, 'Weber, Lukas', 'Lukas Weber', '2027-01-05', '2027-01-08', '2026-12-20 10:11:12', 'ok', 1, '240.5 EUR', 13, '31.265 EUR', 'de', 'Cataleya 1'],
    [4187330220, 'Kaya, Emre', 'Emre Kaya', '2027-01-10', '2027-01-12', '2026-12-21 09:00:00', 'cancelled_by_guest', 1, '180 EUR', 13, '', 'tr', 'Cataleya 1'],
  ])
  assert.deepEqual(problems, [])
  assert.deepEqual(stays[0], {
    reference: '4187330219', guest: 'Lukas Weber', country: 'DE', property: 'Cataleya 1',
    from: '2027-01-05', to: '2027-01-08', bookedOn: '2026-12-20', total: 240.5, commission: 31.265, cancelled: false,
  })
  assert.equal(stays[1].cancelled, true)
  assert.equal(stays[1].commission, null)
})

test('Airbnb earnings: payouts are skipped, American dates are recognised', () => {
  const csv = [
    'Date,Type,Confirmation code,Start date,End date,Nights,Guest,Listing,Currency,Amount,Service fee,Gross earnings',
    '01/06/2027,Payout,,,,,,,EUR,,,',
    '01/06/2027,Reservation,HMABCD1234,01/05/2027,01/08/2027,3,Emily Clarke,"Cataleya 2, Ilidža",EUR,202.80,37.20,240.00',
  ].join('\r\n')
  const { stays } = parseReport(parseTable(csv))
  assert.equal(stays.length, 1)
  assert.deepEqual(stays[0], {
    reference: 'HMABCD1234', guest: 'Emily Clarke', country: null, property: 'Cataleya 2, Ilidža',
    from: '2027-01-05', to: '2027-01-08', bookedOn: null, total: 240, commission: 37.2, cancelled: false,
  })
})

test('European dates with slashes', () => {
  const { stays } = parseReport([['Dolazak', 'Odlazak', 'Cijena', 'Valuta'], ['05/01/2027', '08/01/2027', '1.160,00', 'KM']])
  assert.deepEqual([stays[0].from, stays[0].to], ['2027-01-05', '2027-01-08'])
  assert.equal(Math.round(stays[0].total! * 100) / 100, 593.1)
})

test('dates in every format the files use', () => {
  for (const value of ['2027-01-05', '2027-01-05 14:00', '5. 1. 2027.', '05.01.2027', '5 January 2027', 'Tue, 5 Jan 2027', 'January 5, 2027', '5. januar 2027.', '5. Januar 2027', 46392])
    assert.equal(parseReportDay(value), '2027-01-05', String(value))
  for (const value of ['', '31/02/2027', 'sutra', 12]) assert.equal(parseReportDay(value), null, String(value))
})

test('rows that cannot be read are reported, not dropped in silence', () => {
  const { stays, problems } = parseReport([
    ['Check-in', 'Check-out', 'Price'],
    ['2027-01-05', '2027-01-08', '240 USD'],
    ['2027-01-09', '2027-01-08', '80 EUR'],
    ['2027-01-10', '2027-01-12', ''],
    ['', '', 'Total 320'],
  ])
  assert.deepEqual(problems.map((p) => p.row), [2, 3])
  assert.equal(stays.length, 1)
  assert.equal(stays[0].total, null)
})

test('semicolons, quotes and text copied from Excel', () => {
  assert.deepEqual(parseTable('a;b\r\n"x;1";"say ""hi"""\r\n\r\n'), [['a', 'b'], ['x;1', 'say "hi"']])
  assert.deepEqual(parseTable('a\tb\n1,5\t2'), [['a', 'b'], ['1,5', '2']])
})

test('columns that are not needed never leave the browser', () => {
  const rows = [['Izvještaj za januar'], ['Book Number', 'Check-in', 'Phone number', 'Check-out', 'Price', 'Remarks'], ['1', '2027-01-05', '+49 170', '2027-01-06', '80 EUR', 'alergija']]
  assert.deepEqual(keepKnownColumns(rows), [['Book Number', 'Check-in', 'Check-out', 'Price'], ['1', '2027-01-05', '2027-01-06', '80 EUR']])
  assert.equal(parseReport(keepKnownColumns(rows)).stays[0].total, 80)
})

test('a file without dates is refused with a clear message', () => {
  assert.throws(() => parseReport([['Invoice', 'Amount'], ['1', '2']]), /dolazak/)
})
