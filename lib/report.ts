// lib/report.ts
// Every number of the analytics. Pure logic, no database.
//
// A night carries an equal part of the price of its stay, so a stay from 30 December to
// 2 January gives two nights to December and one to January. Days, months, apartments and
// sources therefore always add up to the same total.
// Per stay (length, how early it was booked, cancellations): counted in the period of arrival.
import { getChannel, type ChannelGroup } from '@/lib/channels'
import { eachNight, nightsOf } from '@/lib/dates'
import type { Range } from '@/lib/ledger'

export interface ReportStay extends Range {
  id: string
  apartmentId: string
  /** Keys from lib/channels.ts */
  channel: string
  foundVia: string | null
  /** Day the guest booked; null when it is not known */
  bookedOn: string | null
  /** Total price in EUR; null when nobody has entered it yet */
  total: number | null
  /** Exact commission in EUR from the platform's report; null: calculated from the rate */
  commission: number | null
  /** Two-letter code */
  country: string | null
  /** false: a direct stay that does not count towards the agreed partner percentage */
  partnerShare: boolean | null
}

export interface CancelledStay extends Range {
  apartmentId: string
  channel: string
}

export interface ReportRates {
  /** Percent */
  booking: number
  airbnb: number
  other: number
  partner: number
}

export interface ReportInput extends Range {
  stays: ReportStay[]
  cancelled: CancelledStay[]
  blocks: (Range & { apartmentId: string })[]
  /** Apartments in the report (one, or all of them) */
  apartmentIds: string[]
  rates: ReportRates
}

/** What every row of every table has */
export interface Totals {
  stays: number
  nights: number
  revenue: number
}

/** The same guests, counted by where they come from */
export interface OriginRow extends Totals {
  /** Average number of nights of the stays that start in this period; 0 when none does */
  averageStay: number
  /** Average price of a night; 0 while no price is known */
  nightPrice: number
}

export interface SourceRow extends OriginRow {
  channel: string
  commission: number
  /** Share of the revenue, 0..1 */
  share: number
  /** What one night leaves after the commission */
  netPerNight: number
  cancelled: number
}

export interface CountryRow extends OriginRow {
  country: string
  leadDays: number | null
}

export interface FoundRow extends OriginRow {
  /** null: nobody has entered it */
  foundVia: string | null
}

export interface DayRow {
  day: string
  /** Apartments with a guest, and apartments that could be sold */
  nights: number
  available: number
  revenue: number
}

export interface WeekdayRow {
  /** 1 Monday ... 7 Sunday */
  weekday: number
  nights: number
  available: number
  occupancy: number
  nightPrice: number
}

export interface Report extends Totals {
  /** Nights that could be sold: all nights without the ones blocked by the host */
  available: number
  /** 0..1 */
  occupancy: number
  /** Average price of a sold night (hotels: ADR), only for nights with a known price */
  nightPrice: number
  /** Revenue divided by all nights that could be sold (hotels: RevPAR) */
  perAvailableNight: number
  commission: number
  /** true when at least one commission is calculated from the rate */
  commissionEstimated: boolean
  /** What stays after platform commission and the partner percentage */
  net: number
  directRevenue: number
  /** 0..1 */
  directShare: number
  /** Direct revenue that counts towards the partner percentage, and the amount itself */
  partnerBase: number
  partnerAmount: number
  /** Guests who saw the apartments on a platform and then booked directly */
  diverted: Totals
  /** Average number of nights of a stay */
  averageStay: number
  /** Average price of a whole stay, only for stays with a known price */
  stayPrice: number
  /** Half of the guests book at least this many days before arrival */
  leadDays: number | null
  cancelled: number
  /** Cancelled out of all bookings with arrival in this period, 0..1 */
  cancelledShare: number
  byDay: DayRow[]
  byWeekday: WeekdayRow[]
  bySource: SourceRow[]
  byGroup: Record<ChannelGroup, number>
  byFound: FoundRow[]
  byCountry: CountryRow[]
  stayLengths: Bucket[]
  leadTimes: Bucket[]
  /** Stays without a price: they are not in the revenue */
  missingPrice: string[]
}

export interface Bucket {
  label: string
  count: number
}

const STAY_BUCKETS: [string, number][] = [
  ['1 noć', 1], ['2 noći', 2], ['3 noći', 3], ['4 noći', 4], ['5 do 6 noći', 6], ['7 i više noći', Infinity],
]
const LEAD_BUCKETS: [string, number][] = [
  ['do 3 dana', 3], ['4 do 7 dana', 7], ['8 do 14 dana', 14], ['15 do 30 dana', 30], ['31 do 60 dana', 60], ['više od 60 dana', Infinity],
]

function sortIntoBuckets(buckets: [string, number][], values: number[]): Bucket[] {
  return buckets.map(([label, limit], index) => ({
    label,
    count: values.filter((v) => v <= limit && (index === 0 || v > buckets[index - 1][1])).length,
  }))
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0)

/** Row of a table that is made when its first stay appears. */
function rowOf<K, V>(rows: Map<K, V>, key: K, empty: () => V): V {
  const row = rows.get(key) ?? empty()
  rows.set(key, row)
  return row
}

function add(row: Totals, nights: number, revenue: number) {
  row.stays += 1
  row.nights += nights
  row.revenue += revenue
}

/** A row while it is being counted */
type Counted<Row> = Row & { priced: number; lengths: number[] }
const nothing = () => ({ stays: 0, nights: 0, revenue: 0, averageStay: 0, nightPrice: 0, priced: 0, lengths: [] as number[] })

function finish<Row extends OriginRow>({ priced, lengths, ...row }: Counted<Row>) {
  return { ...row, averageStay: average(lengths), nightPrice: priced ? row.revenue / priced : 0 }
}

/** Commission rate of a source in percent; direct sources have none. */
export function rateFor(channel: string, rates: ReportRates): number {
  const { kind, group } = getChannel(channel)
  if (kind === 'DIRECT') return 0
  return group === 'BOOKING' ? rates.booking : group === 'AIRBNB' ? rates.airbnb : rates.other
}

export function countsForPartner(stay: Pick<ReportStay, 'channel' | 'partnerShare'>): boolean {
  return getChannel(stay.channel).kind === 'DIRECT' && stay.partnerShare !== false
}

/** Commission of a whole stay in EUR; null while the price is not known. */
export function commissionOf(stay: ReportStay, rates: ReportRates): number | null {
  if (getChannel(stay.channel).kind === 'DIRECT') return 0
  if (stay.commission !== null) return stay.commission
  return stay.total === null ? null : (stay.total * rateFor(stay.channel, rates)) / 100
}

/** Weekday of a night, 1 Monday ... 7 Sunday */
export function weekdayOf(night: string): number {
  return new Date(`${night}T12:00:00Z`).getUTCDay() || 7
}

export function buildReport(input: ReportInput): Report {
  const { from, to, rates } = input
  const apartments = new Set(input.apartmentIds)
  const inReport = (item: Range & { apartmentId: string }) =>
    apartments.has(item.apartmentId) && item.from < to && from < item.to
  const arrives = (item: Range) => item.from >= from && item.from < to

  const days = new Map<string, DayRow>()
  for (const day of eachNight(from, to)) days.set(day, { day, nights: 0, available: apartments.size, revenue: 0 })

  const report = {
    stays: 0, nights: 0, revenue: 0, commission: 0, commissionEstimated: false, directRevenue: 0, partnerBase: 0,
    diverted: { stays: 0, nights: 0, revenue: 0 },
    byGroup: { DIRECT: 0, BOOKING: 0, AIRBNB: 0, OTHER: 0 } as Record<ChannelGroup, number>,
    missingPrice: [] as string[],
  }
  const sources = new Map<string, Counted<SourceRow>>()
  const countries = new Map<string, Counted<CountryRow> & { leads: number[] }>()
  const found = new Map<string | null, Counted<FoundRow>>()
  const weekdays = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, nights: 0, available: 0, priced: 0, revenue: 0 }))
  const lengths: number[] = []
  const leads: number[] = []
  const prices: number[] = []
  const taken = new Set<string>()
  let pricedNights = 0

  for (const stay of input.stays.filter(inReport)) {
    const channel = getChannel(stay.channel)
    const length = nightsOf(stay.from, stay.to)
    const perNight = stay.total === null ? 0 : stay.total / length
    const nights = eachNight(stay.from > from ? stay.from : from, stay.to < to ? stay.to : to)
    const revenue = perNight * nights.length
    const commission = ((commissionOf(stay, rates) ?? 0) / length) * nights.length

    for (const night of nights) {
      const day = days.get(night)!
      day.nights += 1
      day.revenue += perNight
      taken.add(`${stay.apartmentId} ${night}`)
      const weekday = weekdays[weekdayOf(night) - 1]
      weekday.nights += 1
      weekday.revenue += perNight
      if (stay.total !== null) weekday.priced += 1
    }

    add(report, nights.length, revenue)
    report.commission += commission
    report.byGroup[channel.group] += revenue
    if (stay.total === null) report.missingPrice.push(stay.id)
    else {
      pricedNights += nights.length
      if (channel.kind === 'PLATFORM' && stay.commission === null) report.commissionEstimated = true
    }

    const source = rowOf(sources, channel.key, () => ({ ...nothing(), channel: channel.key, commission: 0, share: 0, netPerNight: 0, cancelled: 0 }))
    source.commission += commission
    const country = stay.country ? rowOf(countries, stay.country, () => ({ ...nothing(), country: stay.country!, leadDays: null, leads: [] })) : null
    const origins: Counted<OriginRow>[] = [source, ...(country ? [country] : [])]

    if (channel.kind === 'DIRECT') {
      report.directRevenue += revenue
      if (countsForPartner(stay)) report.partnerBase += revenue
      origins.push(rowOf(found, stay.foundVia, () => ({ ...nothing(), foundVia: stay.foundVia })))
      if (stay.foundVia === 'BOOKING' || stay.foundVia === 'AIRBNB') add(report.diverted, nights.length, revenue)
    }

    for (const row of origins) {
      add(row, nights.length, revenue)
      if (stay.total !== null) row.priced += nights.length
      if (arrives(stay)) row.lengths.push(length)
    }

    if (arrives(stay)) {
      lengths.push(length)
      if (stay.total !== null) prices.push(stay.total)
      if (stay.bookedOn && stay.bookedOn <= stay.from) {
        const lead = nightsOf(stay.bookedOn, stay.from)
        leads.push(lead)
        if (country) country.leads.push(lead)
      }
    }
  }

  for (const block of input.blocks.filter(inReport)) {
    for (const night of eachNight(block.from > from ? block.from : from, block.to < to ? block.to : to)) {
      // A night with a guest is never lost, even if the host also blocked it.
      const key = `${block.apartmentId} ${night}`
      if (taken.has(key)) continue
      taken.add(key)
      days.get(night)!.available -= 1
    }
  }
  for (const day of days.values()) weekdays[weekdayOf(day.day) - 1].available += day.available

  const cancelled = input.cancelled.filter((stay) => apartments.has(stay.apartmentId) && arrives(stay))
  for (const stay of cancelled) {
    const source = sources.get(getChannel(stay.channel).key)
    if (source) source.cancelled += 1
  }

  const byDay = [...days.values()]
  const available = byDay.reduce((sum, day) => sum + day.available, 0)
  const partnerAmount = (report.partnerBase * rates.partner) / 100

  return {
    ...report,
    available,
    occupancy: available ? report.nights / available : 0,
    nightPrice: pricedNights ? report.revenue / pricedNights : 0,
    perAvailableNight: available ? report.revenue / available : 0,
    net: report.revenue - report.commission - partnerAmount,
    directShare: report.revenue ? report.directRevenue / report.revenue : 0,
    partnerAmount,
    averageStay: average(lengths),
    stayPrice: average(prices),
    leadDays: median(leads),
    cancelled: cancelled.length,
    cancelledShare: cancelled.length ? cancelled.length / (cancelled.length + lengths.length) : 0,
    byDay,
    byWeekday: weekdays.map(({ weekday, nights, available: free, priced, revenue }) => ({
      weekday, nights, available: free, occupancy: free ? nights / free : 0, nightPrice: priced ? revenue / priced : 0,
    })),
    bySource: [...sources.values()]
      .map((row) => ({
        ...finish<SourceRow>(row),
        share: report.revenue ? row.revenue / report.revenue : 0,
        netPerNight: row.priced ? (row.revenue - row.commission) / row.priced : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue || b.nights - a.nights),
    byFound: [...found.values()].map((row) => finish<FoundRow>(row)).sort((a, b) => b.revenue - a.revenue || b.nights - a.nights),
    byCountry: [...countries.values()]
      .map(({ leads: early, ...row }) => ({ ...finish<CountryRow>(row), leadDays: median(early) }))
      .sort((a, b) => b.nights - a.nights || b.revenue - a.revenue),
    stayLengths: sortIntoBuckets(STAY_BUCKETS, lengths),
    leadTimes: sortIntoBuckets(LEAD_BUCKETS, leads),
  }
}
