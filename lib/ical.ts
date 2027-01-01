// lib/ical.ts
// Calendar files (iCalendar, .ics) that booking platforms use to exchange taken dates.
import { TIME_ZONE, addDays, isDayKey } from '@/lib/dates'

export interface CalendarEvent {
  uid: string
  /** Arrival day, YYYY-MM-DD */
  start: string
  /** Departure day, YYYY-MM-DD */
  end: string
  summary: string
  description: string
}

const unescape = (text: string) =>
  text.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1')

const escape = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1')

/** 20270105, 20270105T140000 or 20270105T230000Z as a day in Sarajevo. */
function parseDay(value: string): string | null {
  const match = value.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/)
  if (!match) return null
  const [, year, month, day, hour, minute, second, utc] = match
  let key = `${year}-${month}-${day}`
  if (utc) {
    const moment = new Date(`${key}T${hour}:${minute}:${second ?? '00'}Z`)
    if (Number.isNaN(moment.getTime())) return null
    key = new Intl.DateTimeFormat('en-CA', {
      timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(moment)
  }
  return isDayKey(key) ? key : null
}

/** Reads the events of a calendar. Throws when the text is not a calendar at all. */
export function parseCalendar(text: string): CalendarEvent[] {
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('Odgovor nije kalendar.')
  // Long lines are folded: the rest continues on the next line after a space or tab.
  const lines = text.replace(/^\uFEFF/, '').replace(/\r?\n[ \t]/g, '').split(/\r?\n/)
  const events: CalendarEvent[] = []
  let current: Record<string, string> | null = null

  for (const line of lines) {
    if (/^BEGIN:VEVENT/i.test(line)) {
      current = {}
      continue
    }
    if (/^END:VEVENT/i.test(line)) {
      const event = current
      current = null
      if (!event || /^CANCELLED$/i.test(event.STATUS ?? '')) continue
      const start = parseDay(event.DTSTART ?? '')
      if (!start) continue
      const end = parseDay(event.DTEND ?? '') ?? addDays(start, 1)
      // Some calendars end a one-day event on the same day.
      const safeEnd = end > start ? end : addDays(start, 1)
      events.push({
        uid: (event.UID ?? '').trim() || `${start}_${safeEnd}`,
        start,
        end: safeEnd,
        summary: unescape(event.SUMMARY ?? '').trim(),
        description: unescape(event.DESCRIPTION ?? '').trim(),
      })
      continue
    }
    if (!current) continue
    const colon = line.indexOf(':')
    if (colon < 0) continue
    const name = line.slice(0, colon).split(';')[0].toUpperCase()
    if (!(name in current)) current[name] = line.slice(colon + 1)
  }
  return events
}

const compact = (key: string) => key.replace(/-/g, '')

/** RFC 5545: lines longer than 75 bytes are folded. */
function fold(line: string): string {
  const pieces: string[] = []
  let current = ''
  for (const char of line) {
    if (Buffer.byteLength(current + char) > (pieces.length ? 74 : 75)) {
      pieces.push(current)
      current = ''
    }
    current += char
  }
  pieces.push(current)
  return pieces.join('\r\n ')
}

export function buildCalendar(
  name: string,
  events: { uid: string; start: string; end: string; summary: string }[],
  now: Date = new Date()
): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cataleya Residence//Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escape(name)}`,
  ]
  for (const event of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${event.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(event.start)}`,
      `DTEND;VALUE=DATE:${compact(event.end)}`,
      `SUMMARY:${escape(event.summary)}`,
      'END:VEVENT'
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
