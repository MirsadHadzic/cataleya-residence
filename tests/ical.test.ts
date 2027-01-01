import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildCalendar, parseCalendar } from '@/lib/ical'

const calendar = (...events: string[]) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', ...events, 'END:VCALENDAR'].join('\r\n')

test('Booking.com calendar', () => {
  const events = parseCalendar(calendar(
    'BEGIN:VEVENT', 'DTSTART;VALUE=DATE:20270105', 'DTEND;VALUE=DATE:20270108', 'UID:abc@booking.com',
    'SUMMARY:CLOSED - Not available', 'END:VEVENT'
  ))
  assert.deepEqual(events, [{
    uid: 'abc@booking.com', start: '2027-01-05', end: '2027-01-08', summary: 'CLOSED - Not available', description: '',
  }])
})

test('Airbnb calendar with a folded line', () => {
  const [event] = parseCalendar(calendar(
    'BEGIN:VEVENT', 'DTEND;VALUE=DATE:20270212', 'DTSTART;VALUE=DATE:20270210', 'UID:1418fb94e984-x@airbnb.com',
    'DESCRIPTION:Reservation URL: https://www.airbnb.com/hosting/reservations/de', ' tails/HMABCD1234\\nPhone Number (Last 4 Digits): 1234',
    'SUMMARY:Reserved', 'END:VEVENT'
  ))
  assert.equal(event.summary, 'Reserved')
  assert.match(event.description, /reservations\/details\/HMABCD1234\nPhone/)
})

test('times, cancelled events and events without an end', () => {
  const events = parseCalendar(calendar(
    // 23:00 UTC is already the next day in Sarajevo
    'BEGIN:VEVENT', 'UID:1', 'DTSTART:20270104T230000Z', 'DTEND:20270107T230000Z', 'SUMMARY:x', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:2', 'DTSTART;VALUE=DATE:20270110', 'DTEND;VALUE=DATE:20270112', 'STATUS:CANCELLED', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:3', 'DTSTART;VALUE=DATE:20270115', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:4', 'DTSTART;VALUE=DATE:20270120', 'DTEND;VALUE=DATE:20270120', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:5', 'DTSTART;VALUE=DATE:20270231', 'END:VEVENT'
  ))
  assert.deepEqual(events.map((e) => [e.uid, e.start, e.end]), [
    ['1', '2027-01-05', '2027-01-08'], ['3', '2027-01-15', '2027-01-16'], ['4', '2027-01-20', '2027-01-21'],
  ])
})

test('a web page instead of a calendar is an error, an empty calendar is not', () => {
  assert.throws(() => parseCalendar('<html>Sign in</html>'))
  assert.deepEqual(parseCalendar(calendar()), [])
})

test('our calendar can be read back and has no line longer than 75 bytes', () => {
  const text = buildCalendar('Cataleya 1, Ilidža', [
    { uid: 'b1@cataleyresidence-sarajevo.com', start: '2027-01-05', end: '2027-01-08', summary: 'Zauzeto; čšžćđ '.repeat(8) },
  ], new Date('2027-01-01T10:00:00Z'))
  assert.ok(text.split('\r\n').every((line) => Buffer.byteLength(line) <= 75))
  assert.match(text, /DTSTAMP:20270101T100000Z/)
  const [event] = parseCalendar(text)
  assert.deepEqual([event.uid, event.start, event.end], ['b1@cataleyresidence-sarajevo.com', '2027-01-05', '2027-01-08'])
  assert.equal(event.summary, 'Zauzeto; čšžćđ '.repeat(8).trim())
})
