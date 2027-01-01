// lib/platformReport.ts
// Reads the reservation reports that hosts download from the platforms and turns them into
// plain reservations: number, guest, country, dates, price and commission.
//
// Calendars carry only dates, so these reports are the source of exact prices.
//   Booking.com: Finance > Reservation statements (CSV), or Reservations > Download (Excel)
//   Airbnb: Earnings > export (CSV)
// Columns are found by their names (English, Bosnian/Croatian/Serbian, German), so the order
// and extra columns do not matter.
import { isDayKey, nightsOf } from '@/lib/dates'
import { isCurrency, parseAmount, toEur } from '@/lib/money'

export type Cell = string | number | null | undefined

export interface ReportedStay {
  reference: string | null
  guest: string | null
  /** Two-letter code, when the report has it */
  country: string | null
  property: string | null
  from: string
  to: string
  /** Day the guest booked */
  bookedOn: string | null
  /** EUR */
  total: number | null
  commission: number | null
  cancelled: boolean
}

export interface ParsedReport {
  stays: ReportedStay[]
  /** Rows that look like reservations but could not be read (row numbers as in Excel) */
  problems: { row: number; reason: string }[]
}

const plain = (value: Cell) =>
  String(value ?? '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

// The first name that exists in the file wins.
const COLUMNS: Record<string, string[]> = {
  reference: ['book number', 'booking number', 'reservation number', 'confirmation code', 'book nr', 'broj rezervacije', 'broj potvrde', 'kod za potvrdu', 'buchungsnummer', 'bestatigungscode'],
  guest: ['guest name(s)', 'guest names', 'guest name', 'guest', 'ime gosta', 'ime(na) gosta', 'gost', 'name des gastes', 'gast', 'booked by', 'booker name', 'rezervisao', 'rezervirao/la'],
  country: ['booker country', 'guest country', 'drzava gosta', 'zemlja gosta', 'drzava osobe koja je rezervirala', 'land des buchers'],
  property: ['property name', 'listing', 'unit type', 'room type', 'naziv objekta', 'oglas', 'tip jedinice', 'unterkunft', 'inserat', 'hotel name'],
  from: ['check-in', 'check in', 'arrival', 'start date', 'arrival date', 'prijava', 'dolazak', 'datum dolaska', 'datum pocetka', 'anreise', 'startdatum'],
  to: ['check-out', 'check out', 'departure', 'end date', 'departure date', 'odjava', 'odlazak', 'datum odlaska', 'datum zavrsetka', 'abreise', 'enddatum'],
  total: ['gross earnings', 'final amount', 'price', 'total', 'amount', 'bruto zarada', 'konacni iznos', 'cijena', 'ukupno', 'iznos', 'bruttoeinnahmen', 'endbetrag', 'preis', 'betrag'],
  commission: ['commission amount', 'service fee', 'host fee', 'commission', 'iznos provizije', 'naknada za uslugu', 'provizija', 'kommissionsbetrag', 'servicegebuhr', 'kommission'],
  currency: ['currency', 'valuta', 'wahrung'],
  bookedOn: ['booked on', 'booking date', 'book date', 'datum rezervacije', 'rezervisano', 'rezervirano', 'gebucht am', 'buchungsdatum'],
  status: ['status', 'stanje', 'reservation status'],
  type: ['type', 'tip', 'vrsta', 'typ'],
}

const MONTHS: Record<string, number> = Object.fromEntries(
  [
    ['jan', 'sij'], ['feb', 'velj'], ['mar', 'ozu', 'mrz'], ['apr', 'tra'], ['may', 'maj', 'svi', 'mai'], ['jun', 'lip'],
    ['jul', 'srp'], ['aug', 'avg', 'kol'], ['sep', 'ruj'], ['oct', 'okt', 'lis'], ['nov', 'stu'], ['dec', 'dez', 'pro'],
  ].flatMap((names, index) => names.map((name) => [name, index + 1]))
)

const pad = (n: number) => String(n).padStart(2, '0')
const toKey = (y: number, m: number, d: number) => {
  const key = `${y}-${pad(m)}-${pad(d)}`
  return isDayKey(key) ? key : null
}

/** 05/01/2027 can be 5 January or 1 May: the whole file decides which. */
export type SlashOrder = 'DMY' | 'MDY'

export function parseReportDay(value: Cell, slashOrder: SlashOrder = 'DMY'): string | null {
  if (typeof value === 'number') {
    // Excel counts days from 30 December 1899.
    if (value < 20000 || value > 80000) return null
    return new Date(Math.round(value - 25569) * 86400000).toISOString().slice(0, 10)
  }
  const text = plain(value)
  let m = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (m) return toKey(+m[1], +m[2], +m[3])
  m = text.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/)
  if (m) return toKey(+m[3], +m[2], +m[1])
  m = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/)
  if (m) return slashOrder === 'MDY' ? toKey(+m[3], +m[1], +m[2]) : toKey(+m[3], +m[2], +m[1])
  // "14 December 2026", "14. dec 2026.", "Mon, 14 Dec 2026"
  m = text.match(/(?:^|[\s,])(\d{1,2})\.?\s+([a-z]{3,})\.?,?\s+(\d{4})/)
  if (m) {
    const month = MONTHS[m[2].slice(0, 4)] ?? MONTHS[m[2].slice(0, 3)]
    return month ? toKey(+m[3], month, +m[1]) : null
  }
  // "December 14, 2026"
  m = text.match(/([a-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/)
  if (m) {
    const month = MONTHS[m[1].slice(0, 3)]
    return month ? toKey(+m[3], month, +m[2]) : null
  }
  return null
}

/** The right order is the one in which every date exists and the stays are short. */
function slashOrderOf(ranges: [Cell, Cell][]): SlashOrder {
  const cost = (order: SlashOrder) =>
    ranges.reduce((sum, [a, b]) => {
      const from = parseReportDay(a, order)
      const to = parseReportDay(b, order)
      if (!from || !to || to <= from) return sum + 1000
      return sum + nightsOf(from, to)
    }, 0)
  return cost('MDY') < cost('DMY') ? 'MDY' : 'DMY'
}

/** "240.50 EUR", "€ 240", "160 KM": the three-letter code, or null when there is none. */
function currencyCode(value: Cell): string | null {
  const text = String(value ?? '').toUpperCase()
  if (text.includes('€')) return 'EUR'
  if (/\bKM\b/.test(text)) return 'BAM'
  return text.match(/\b[A-Z]{3}\b/)?.[0] ?? null
}

/**
 * "31.265" is thirty-one with cents in one file and thirty-one thousand in another. Amounts
 * with one, two or more than three digits after the last sign show what the file means.
 */
function decimalSignOf(cells: Cell[]): '.' | ',' | null {
  const votes = { '.': 0, ',': 0 }
  for (const cell of cells) {
    const last = typeof cell === 'string' ? cell.match(/\d([.,])(\d+)(?!.*\d)/) : null
    if (last && last[2].length !== 3) votes[last[1] as '.' | ','] += 1
  }
  return votes['.'] === votes[','] ? null : votes['.'] > votes[','] ? '.' : ','
}

function readAmount(value: Cell, sign: '.' | ',' | null): number | null {
  if (typeof value === 'number') return value
  const text = String(value ?? '')
  if (!sign) return parseAmount(text)
  const cleaned = text.replace(sign === '.' ? /[^\d.-]/g : /[^\d,-]/g, '').replace(',', '.')
  const amount = Number(cleaned)
  return /\d/.test(cleaned) && Number.isFinite(amount) ? amount : null
}

/** Splits CSV or text copied from Excel into cells. */
export function parseTable(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '')
  const head = source.slice(0, source.indexOf('\n') + 1 || undefined)
  const separator = ['\t', ';', ','].reduce((best, sign) =>
    head.split(sign).length > head.split(best).length ? sign : best)
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { cell += '"'; i += 1 }
      else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"' && cell === '') quoted = true
    else if (char === separator) { rows.at(-1)!.push(cell); cell = '' }
    else if (char === '\n') { rows.at(-1)!.push(cell.replace(/\r$/, '')); cell = ''; rows.push([]) }
    else cell += char
  }
  rows.at(-1)!.push(cell.replace(/\r$/, ''))
  return rows.filter((row) => row.some((c) => c.trim() !== ''))
}

function findColumns(row: Cell[]): Record<string, number> {
  const names = row.map(plain)
  const found: Record<string, number> = {}
  for (const [field, aliases] of Object.entries(COLUMNS)) {
    const alias = aliases.find((name) => names.includes(name))
    if (alias) found[field] = names.indexOf(alias)
  }
  return found
}

const findHeader = (rows: Cell[][]) =>
  rows.findIndex((row) => {
    const columns = findColumns(row)
    return 'from' in columns && 'to' in columns
  })

/**
 * Only the columns that are used, so that addresses, phone numbers and remarks from the file
 * never leave the computer of the person who opened it.
 */
export function keepKnownColumns(rows: Cell[][]): Cell[][] {
  const header = findHeader(rows)
  if (header < 0) return rows.slice(0, 1)
  const used = [...new Set(Object.values(findColumns(rows[header])))].sort((a, b) => a - b)
  return rows.slice(header).map((row) => used.map((index) => row[index] ?? ''))
}

export function parseReport(rows: Cell[][]): ParsedReport {
  const headerIndex = findHeader(rows)
  if (headerIndex < 0) {
    throw new Error('U fajlu nema kolona za dolazak i odlazak. Provjerite da li je to izvještaj o rezervacijama.')
  }
  const columns = findColumns(rows[headerIndex])
  const cell = (row: Cell[], field: string): Cell => (field in columns ? row[columns[field]] : undefined)
  const body = rows.slice(headerIndex + 1)
  const slashOrder = slashOrderOf(
    body.filter((row) => plain(cell(row, 'from'))).map((row) => [cell(row, 'from'), cell(row, 'to')])
  )
  const sign = decimalSignOf(body.flatMap((row) => [cell(row, 'total'), cell(row, 'commission')]))

  const stays: ReportedStay[] = []
  const problems: ParsedReport['problems'] = []
  body.forEach((row, index) => {
    const line = headerIndex + index + 2
    // Airbnb lists payouts and corrections in the same file.
    const type = plain(cell(row, 'type'))
    if (type && !/reserv|rezerv|buchung/.test(type)) return
    if (!plain(cell(row, 'from')) && !plain(cell(row, 'to'))) return

    const from = parseReportDay(cell(row, 'from'), slashOrder)
    const to = parseReportDay(cell(row, 'to'), slashOrder)
    if (!from || !to || to <= from) {
      problems.push({ row: line, reason: 'Datumi se ne mogu pročitati.' })
      return
    }
    const totalCell = cell(row, 'total')
    const currency = currencyCode(cell(row, 'currency')) ?? currencyCode(totalCell) ?? 'EUR'
    if (!isCurrency(currency)) {
      problems.push({ row: line, reason: `Valuta ${currency} nije podržana.` })
      return
    }
    const total = readAmount(totalCell, sign)
    const commission = readAmount(cell(row, 'commission'), sign)
    const country = String(cell(row, 'country') ?? '').trim().toUpperCase()
    const text = (field: string) => String(cell(row, field) ?? '').trim() || null
    stays.push({
      reference: text('reference'),
      guest: text('guest'),
      country: /^[A-Z]{2}$/.test(country) ? country : null,
      property: text('property'),
      from,
      to,
      bookedOn: parseReportDay(cell(row, 'bookedOn'), slashOrder),
      total: total === null ? null : toEur(total, currency),
      commission: commission === null ? null : toEur(Math.abs(commission), currency),
      cancelled: /cancel|no.?show|otkaz|storn|nedolaz/.test(plain(cell(row, 'status'))),
    })
  })
  return { stays, problems }
}
