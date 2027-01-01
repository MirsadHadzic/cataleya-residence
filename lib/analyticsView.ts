// lib/analyticsView.ts
// Periods of the analytics page: what was chosen, what has already happened, what is still ahead
// and what it is compared with. Pure logic, no database.
import type { AdminData } from '@/lib/adminData'
import type { Filter } from '@/components/admin/record/Filters'
import { addDays, addMonths, isDayKey, isMonthKey, monthName, monthRange, nightsOf } from '@/lib/dates'
import type { Range } from '@/lib/ledger'
import { buildReport, type Report } from '@/lib/report'

export interface Period extends Range {
  kind: 'year' | 'month' | 'custom'
  /** Year shown in the charts */
  year: string
  /** For the middle of a sentence: "u 2027.", "januar 2027.", "u izabranom periodu" */
  name: string
}

export function readPeriod(query: { period?: string; from?: string; to?: string }, today: string): Period {
  const { period = '' } = query
  if (isMonthKey(period)) return { kind: 'month', year: period.slice(0, 4), name: monthName(period), ...monthRange(period) }
  if (period === 'custom') {
    const from = isDayKey(query.from) ? query.from : `${today.slice(0, 7)}-01`
    const to = isDayKey(query.to) && query.to > from ? query.to : addDays(from, 30)
    return { kind: 'custom', year: from.slice(0, 4), name: 'u izabranom periodu', from, to }
  }
  const year = /^20\d\d$/.test(period) ? period : today.slice(0, 4)
  return { kind: 'year', year, name: `u ${year}.`, from: `${year}-01-01`, to: `${Number(year) + 1}-01-01` }
}

/** The selects "Period" and "Apartman" of a page with numbers. */
export function reportFilters(data: AdminData, period: Period, apartmentId?: string): Filter[] {
  const thisYear = Number(data.today.slice(0, 4))
  const years = data.stays.map((stay) => Number(stay.from.slice(0, 4)))
  const [first, last] = [Math.min(thisYear, ...years.slice(0, 1)), Math.max(thisYear, ...years.slice(-1))]
  const options = Array.from({ length: Math.min(20, last - first + 1) }, (_, i) => String(last - i)).flatMap((year): [string, string][] => [
    [year, `Cijela ${year}.`], ...(year === period.year ? monthsOf(year).map((m): [string, string] => [m, monthName(m)]) : []),
  ])
  const chosen = period.kind === 'custom' ? 'custom' : period.kind === 'month' ? period.from.slice(0, 7) : period.year
  return [
    { name: 'period', label: 'Period', value: options.some(([key]) => key === chosen) || chosen === 'custom' ? chosen : period.year, options: [...options, ['custom', 'Izaberi datume']] },
    { name: 'apartment', label: 'Apartman', value: apartmentId ?? '', options: [['', 'Svi apartmani'], ...data.apartments.map((a): [string, string] => [a.id, a.name])] },
  ]
}

export function reportOf(data: AdminData, range: Range, apartmentId?: string): Report {
  const { stays, cancelled, blocks, rates } = data
  return buildReport({ ...range, stays, cancelled, blocks, rates, apartmentIds: apartmentId ? [apartmentId] : data.apartments.map((a) => a.id) })
}

/** Nights until yesterday: only these are earned. */
export function doneIn(data: AdminData, range: Range, apartmentId?: string): Report {
  const to = range.to > data.today ? data.today : range.to
  return reportOf(data, { from: range.from < to ? range.from : to, to }, apartmentId)
}

/** Nights from tonight to the end of the period; null when it is over. */
export function aheadIn(data: AdminData, range: Range, apartmentId?: string): Report | null {
  if (range.to <= data.today) return null
  return reportOf(data, { from: range.from > data.today ? range.from : data.today, to: range.to }, apartmentId)
}

export interface Comparison {
  report: Report
  text: string
}

/**
 * A fair comparison: a month that still runs is compared with the same number of days, and a
 * year with the same part of the year before. null when the record does not go back that far.
 */
export function comparisonFor(data: AdminData, period: Period, apartmentId?: string): Comparison | null {
  const end = period.to > data.today ? data.today : period.to
  const days = nightsOf(period.from, end)
  if (days <= 0) return null
  const running = end !== period.to
  const from = period.kind === 'month' ? `${addMonths(period.from.slice(0, 7), -1)}-01`
    : period.kind === 'year' ? `${Number(period.year) - 1}-01-01` : addDays(period.from, -days)
  const to = running || period.kind === 'custom' ? addDays(from, days) : period.from
  const first = data.stays[0]?.from
  if (!first || first > from) return null
  const text = period.kind === 'month' ? (running ? 'prema istim danima prošlog mjeseca' : 'prema prošlom mjesecu')
    : period.kind === 'year' ? (running ? 'prema istom periodu lani' : 'prema prošloj godini') : 'prema prethodnom periodu'
  return { report: reportOf(data, { from, to }, apartmentId), text }
}

export function monthsOf(year: string): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)
}
