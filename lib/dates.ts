// lib/dates.ts
// Calendar days as plain YYYY-MM-DD text ("day keys"), so that time zones can never move
// a night to another day. A night is named after the day it starts: the night from the
// 5th to the 6th is "2027-01-05". Ranges are [from, to): the departure day is not included.

export const TIME_ZONE = 'Europe/Sarajevo'

const MONTHS = ['januar', 'februar', 'mart', 'april', 'maj', 'juni', 'juli', 'august', 'septembar', 'oktobar', 'novembar', 'decembar']
// After "do", "od", "poslije": 5. do 8. januara
const MONTHS_GENITIVE = ['januara', 'februara', 'marta', 'aprila', 'maja', 'juna', 'jula', 'augusta', 'septembra', 'oktobra', 'novembra', 'decembra']
const MONTHS_SHORT = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
const WEEKDAYS = ['nedjelja', 'ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota']
const WEEKDAYS_SHORT = ['ned', 'pon', 'uto', 'sri', 'čet', 'pet', 'sub']

const KEY = /^\d{4}-\d{2}-\d{2}$/

/** Day in Sarajevo at this moment. */
export function todayKey(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now)
}

/** Day of a date saved in the database (stays are saved at noon). */
export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function isDayKey(value: unknown): value is string {
  if (typeof value !== 'string' || !KEY.test(value)) return false
  const date = new Date(`${value}T12:00:00Z`)
  return !Number.isNaN(date.getTime()) && dayKey(date) === value
}

export function addDays(key: string, days: number): string {
  const date = new Date(`${key}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return dayKey(date)
}

/** Number of nights between two days. */
export function nightsOf(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000)
}

/** Every night in [from, to). */
export function eachNight(from: string, to: string): string[] {
  const nights: string[] = []
  for (let key = from; key < to; key = addDays(key, 1)) nights.push(key)
  return nights
}

export function monthOf(key: string): string {
  return key.slice(0, 7)
}

export function isMonthKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function addMonths(month: string, count: number): string {
  const [year, m] = month.split('-').map(Number)
  const index = year * 12 + (m - 1) + count
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

export function monthRange(month: string): { from: string; to: string } {
  return { from: `${month}-01`, to: `${addMonths(month, 1)}-01` }
}

// --- Bosnian texts -----------------------------------------------------------

function parts(key: string) {
  const [year, month, day] = key.split('-').map(Number)
  return { year, month, day, weekday: new Date(`${key}T12:00:00Z`).getUTCDay() }
}

/** "januar 2027." */
export function monthName(month: string): string {
  const [year, m] = month.split('-').map(Number)
  return `${MONTHS[m - 1]} ${year}.`
}

/** "jan" */
export function monthShort(month: string): string {
  return MONTHS_SHORT[Number(month.slice(5, 7)) - 1]
}

/** "četvrtak, 31. decembar 2026." */
export function longDay(key: string): string {
  const { year, month, day, weekday } = parts(key)
  return `${WEEKDAYS[weekday]}, ${day}. ${MONTHS[month - 1]} ${year}.`
}

/** "Četvrtak, 31. decembar", for the title of a page */
export function dayTitle(key: string): string {
  const name = longDay(key).replace(/ \d{4}\.$/, '')
  return name.charAt(0).toUpperCase() + name.slice(1)
}

/** "5. januar" */
export function shortDay(key: string): string {
  const { month, day } = parts(key)
  return `${day}. ${MONTHS[month - 1]}`
}

/** "5. 1. 2027." */
export function numericDay(key: string): string {
  const { year, month, day } = parts(key)
  return `${day}. ${month}. ${year}.`
}

export function weekdayShort(key: string): string {
  return WEEKDAYS_SHORT[parts(key).weekday]
}

/** "5. januara", for the middle of a sentence: "zauzeto do 5. januara" */
export function dayGenitive(key: string): string {
  const { month, day } = parts(key)
  return `${day}. ${MONTHS_GENITIVE[month - 1]}`
}

/** Arrival and departure day: "5. do 8. januara" or "30. decembra do 2. januara". */
export function stayText(from: string, to: string): string {
  return monthOf(from) === monthOf(to)
    ? `${parts(from).day}. do ${dayGenitive(to)}`
    : `${dayGenitive(from)} do ${dayGenitive(to)}`
}

/** "5. do 8. januara 2027.", for the change history */
export function stayTextWithYear(from: string, to: string): string {
  return `${stayText(from, to)} ${to.slice(0, 4)}.`
}

/** Nights by the day they start: "3. januar", "3. i 4. januar" or "3. do 6. januara". */
export function nightsText(from: string, to: string): string {
  const last = addDays(to, -1)
  if (last <= from) return shortDay(from)
  if (addDays(from, 1) < last) return stayText(from, last)
  return monthOf(from) === monthOf(last)
    ? `${parts(from).day}. i ${shortDay(last)}`
    : `${shortDay(from)} i ${shortDay(last)}`
}

/** 1 noć, 2 noći, 5 noći */
export function countNights(count: number): string {
  return `${count} ${count % 10 === 1 && count % 100 !== 11 ? 'noć' : 'noći'}`
}

/** "prije 6 minuta", "prije 2 h", "prije 3 dana" */
export function timeAgo(date: Date, now = new Date()): string {
  const minutes = Math.max(0, Math.round((now.getTime() - date.getTime()) / 60_000))
  if (minutes < 1) return 'upravo sada'
  if (minutes < 60) return `prije ${minutes} ${minutes % 10 === 1 && minutes !== 11 ? 'minutu' : 'minuta'}`
  if (minutes < 48 * 60) return `prije ${Math.round(minutes / 60)} h`
  return `prije ${countDays(minutes / 60 / 24)}`
}

/** 1 dan, 2 dana, 21 dan */
export function countDays(count: number): string {
  const days = Math.round(count)
  return `${days} ${days % 10 === 1 && days % 100 !== 11 ? 'dan' : 'dana'}`
}

/** 1 rezervacija, 2 rezervacije, 5 rezervacija */
export function countBookings(count: number): string {
  const one = count % 10 === 1 && count % 100 !== 11
  const few = count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14)
  return `${count} ${one ? 'rezervacija' : few ? 'rezervacije' : 'rezervacija'}`
}
