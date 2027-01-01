// app/admin/analytics/page.tsx
// Numbers of the business: overview, days, guests, what next, and the agreed percentage.
// Every number comes from lib/report.ts, so all tables add up to the same total.
export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { Check, ChevronRight } from 'lucide-react'
import { Columns, YearGrid, type ColumnRow } from '@/components/admin/record/Charts'
import { Bars, Figures } from '@/components/admin/record/Figures'
import { CurrencyFilter, DateRange, Filters } from '@/components/admin/record/Filters'
import { decimal, money as format, percent, plural, sentence } from '@/components/admin/record/format'
import { HistoryList } from '@/components/admin/record/HistoryList'
import { Legend, MonthSteps } from '@/components/admin/record/Ledger'
import { findTasks, loadAdminData, type AdminData } from '@/lib/adminData'
import { buildAdvice } from '@/lib/advice'
import { aheadIn, comparisonFor, doneIn, monthsOf, readPeriod, reportOf, type Period } from '@/lib/analyticsView'
import { GROUPS, GROUP_ORDER, foundLabel, getChannel } from '@/lib/channels'
import { countryName } from '@/lib/countries'
import {
  addDays, countBookings, countDays, countNights, dayGenitive, eachNight, isMonthKey, longDay, monthName, monthOf, monthRange, monthShort,
  nightsOf, nightsText, numericDay, stayTextWithYear,
} from '@/lib/dates'
import { formatMoney, type Currency } from '@/lib/money'
import { buildOutlook } from '@/lib/outlook'
import { prisma } from '@/lib/prisma'
import { countsForPartner, type Bucket, type Report } from '@/lib/report'

const TABS = { overview: 'Pregled', days: 'Po danima', guests: 'Gosti i izvori', next: 'Šta dalje', settlement: 'Obračun' } as const
type Tab = keyof typeof TABS
const WEEKDAYS = ['ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota', 'nedjelja']

type Query = Partial<Record<'tab' | 'period' | 'from' | 'to' | 'apartment' | 'currency' | 'days' | 'history', string>>

/** What every tab gets */
interface View {
  data: AdminData
  period: Period
  apartmentId?: string
  currency: Currency
  money: (eur: number) => string
  href: (values: Query) => string
  daysMonth: string
  historyLimit: number
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const [query, data] = await Promise.all([searchParams, loadAdminData()])
  const tab: Tab = query.tab && query.tab in TABS ? (query.tab as Tab) : 'overview'
  const period = readPeriod(query, data.today)
  const apartmentId = data.apartments.find((a) => a.id === query.apartment)?.id
  const currency: Currency = query.currency === 'BAM' ? 'BAM' : 'EUR'
  const href = (values: Query) => {
    const next = new URLSearchParams(Object.entries({ ...query, ...values }).filter((entry): entry is [string, string] => Boolean(entry[1])))
    return `/admin/analytics?${next}`
  }
  const view: View = {
    data, period, apartmentId, currency, href,
    money: (eur) => format(eur, currency),
    daysMonth: isMonthKey(query.days) ? query.days : period.kind === 'month' ? monthOf(period.from) : period.year === data.today.slice(0, 4) ? monthOf(data.today) : `${period.year}-12`,
    historyLimit: Math.min(1000, Number(query.history) || 30),
  }

  // Years with at least one reservation, and this one.
  const thisYear = Number(data.today.slice(0, 4))
  const firstYear = Math.min(thisYear, ...data.stays.slice(0, 1).map((stay) => Number(stay.from.slice(0, 4))))
  const lastYear = Math.max(thisYear, ...data.stays.slice(-1).map((stay) => Number(stay.from.slice(0, 4))))
  const years = Array.from({ length: Math.min(20, lastYear - firstYear + 1) }, (_, i) => String(lastYear - i))
  const periods: [string, string][] = years.flatMap((year): [string, string][] => [
    [year, `Cijela ${year}.`], ...(year === period.year ? monthsOf(year).map((m) => [m, monthName(m)] as [string, string]) : []),
  ])

  const { gaps, withoutPrice } = findTasks(data)
  const missing = [
    gaps.length > 0 && countNights(gaps.reduce((sum, gap) => sum + nightsOf(gap.from, gap.to), 0)),
    withoutPrice.length > 0 && plural(withoutPrice.length, 'cijena', 'cijene', 'cijena'),
  ].filter(Boolean)

  return (
    <div className="adm">
      <div className="head filters">
        <h1>Analitika</h1>
        <Filters filters={[
          ...(tab === 'next' ? [] : [{ name: 'period', label: 'Period', value: period.kind === 'custom' ? 'custom' : query.period && periods.some(([key]) => key === query.period) ? query.period : period.year, options: [...periods, ['custom', 'Izaberi datume'] as [string, string]] }]),
          { name: 'apartment', label: 'Apartman', value: apartmentId ?? '', options: [['', 'Svi apartmani'], ...data.apartments.map((a) => [a.id, a.name] as [string, string])] },
        ]} />
        <CurrencyFilter value={currency} />
      </div>
      {period.kind === 'custom' && tab !== 'next' && <DateRange key={`${period.from} ${period.to}`} from={period.from} to={period.to} />}
      <nav className="tabs" aria-label="Analitika">
        {(Object.entries(TABS) as [Tab, string][]).map(([key, label]) => (
          <Link key={key} href={href({ tab: key })} aria-current={key === tab ? 'page' : undefined} scroll={false}>{label}</Link>
        ))}
      </nav>
      <div className="stack">
        <p className={`state ${missing.length || data.settings.trackFrom >= data.today ? 'warn' : ''}`}>
          {data.settings.trackFrom >= data.today ? <>Evidencija počinje {numericDay(data.settings.trackFrom)}</> : missing.length ? <>Nedostaje: {missing.join(' i ')}. <Link href="/admin">Popuni</Link></> : <><Check size={20} />Podaci su potpuni do {dayGenitive(addDays(data.today, -1))}.</>}
        </p>
        {tab !== 'next' && period.from < data.settings.trackFrom && (
          <p className="mut small">Evidencija se vodi od {numericDay(data.settings.trackFrom)} Za ranije dane brojke su onoliko potpune koliko je naknadno upisano.</p>
        )}
        {tab === 'overview' && <Overview {...view} />}
        {tab === 'days' && <Days {...view} />}
        {tab === 'guests' && <Guests {...view} />}
        {tab === 'next' && <NextSteps {...view} />}
        {tab === 'settlement' && <Settlement {...view} />}
      </div>
    </div>
  )
}

// --- Overview ----------------------------------------------------------------

type NumberKey = { [K in keyof Report]: Report[K] extends number | null ? K : never }[keyof Report]

function Overview({ data, period, apartmentId, currency, money, href }: View) {
  const now = doneIn(data, period, apartmentId)
  const later = aheadIn(data, period, apartmentId)
  const before = comparisonFor(data, period, apartmentId)
  const months = monthsOf(period.year)
  const partner = data.settings.partnerRate

  const change = (key: NumberKey, how: 'percent' | 'points' = 'percent', better: 'more' | 'less' | 'neither' = 'more') => {
    const [a, b] = [now[key], before?.report[key]]
    if (!before || a === null || b === null || b === undefined || (how === 'percent' && !b)) return null
    const value = Math.round(how === 'points' ? (a - b) * 100 : ((a - b) / b) * 100)
    const good = better === 'less' ? value <= 0 : value >= 0
    const unit = how === 'percent' ? '%' : ` ${plural(Math.abs(value), 'procentni poen', 'procentna poena', 'procentnih poena').replace(/^\d+ /, '')}`
    return (
      <span className={`small ${better === 'neither' || value === 0 ? 'mut' : good ? 'good' : 'red'}`}>
        {value > 0 ? '+' : value < 0 ? '−' : ''}{Math.abs(value)}{unit} {before.text}
      </span>
    )
  }

  return (
    <>
      <Figures items={[
        { label: 'Zarada', value: money(now.revenue), change: change('revenue') },
        { label: 'Ostaje vlasniku', hint: partner > 0 ? `poslije provizije i dogovorenih ${String(partner).replace('.', ',')}%` : 'poslije provizije platformi', value: money(now.net), change: change('net') },
        { label: 'Popunjenost', value: percent(now.occupancy), change: change('occupancy', 'points') },
        { label: 'Prosječna cijena noći', hint: 'hoteli: ADR', value: money(now.nightPrice), change: change('nightPrice') },
        { label: 'Zarada po raspoloživoj noći', hint: 'hoteli: RevPAR', value: money(now.perAvailableNight), change: change('perAvailableNight') },
        { label: 'Prosječan boravak', value: now.averageStay ? `${decimal(now.averageStay)} noći` : 'nema', change: change('averageStay', 'percent', 'neither') },
        { label: 'Rezervišu unaprijed', value: now.leadDays === null ? 'nema' : countDays(now.leadDays), change: change('leadDays', 'percent', 'neither') },
        { label: 'Otkazano', value: percent(now.cancelledShare), change: change('cancelledShare', 'points', 'less') },
      ]} />
      {(later?.nights ?? 0) > 0 && (
        <p className="strip">Brojke su do jučer. Već upisano unaprijed {period.kind === 'year' ? 'do kraja godine' : 'u ovom periodu'}: <b>{countNights(later!.nights)}, {money(later!.revenue)}</b>.</p>
      )}
      {now.commissionEstimated && <p className="mut small">Dio provizije je računat po procentu iz postavki. Tačan iznos dolazi iz izvještaja platforme (Kanali).</p>}

      <section className="card">
        <h2>{now.revenue > 0 ? `Direktne rezervacije donose ${percent(now.directShare)} zarade` : 'Zarada po mjesecima'}</h2>
        <p className="mut para">Zarada po mjesecima {period.year}{apartmentId && `, ${data.apartments.find((a) => a.id === apartmentId)?.name}`}. Klik na mjesec otvara njegove brojke.</p>
        <Columns
          label={`Zarada po mjesecima, ${period.year}.`} currency={currency} markBest
          rows={months.map((month): ColumnRow => {
            const range = monthRange(month)
            const done = doneIn(data, range, apartmentId)
            const ahead = aheadIn(data, range, apartmentId)?.revenue ?? 0
            const selected = period.kind === 'month' && monthOf(period.from) === month
            return {
              key: month, label: monthShort(month), short: monthShort(month)[0].toUpperCase(), groups: done.byGroup, ahead, selected,
              go: { period: selected ? period.year : month, days: '' },
              tip: [`${monthName(month)} ${money(done.revenue)}`, ...groupLines(done, money), ...(ahead > 0 ? [`Upisano unaprijed: ${money(ahead)}`] : [])],
            }
          })}
        />
        <Legend><Ahead /></Legend>
      </section>

      <section className="card">
        <h2>Po apartmanu</h2>
        <Table head={['Apartman', 'Zarada', 'Popunjeno', 'Cijena noći', 'Po raspoloživoj', 'Boravak', 'Direktno']}
          rows={data.apartments.map((a) => {
            const r = doneIn(data, period, a.id)
            return [<span key="n" className="num">{a.name}</span>, <b key="r">{money(r.revenue)}</b>, percent(r.occupancy), money(r.nightPrice), money(r.perAvailableNight), decimal(r.averageStay), percent(r.directShare)]
          })} />
      </section>

      <section className="card">
        <h2>Mjesec po mjesec</h2>
        <Table head={['Mjesec', 'Zarada', 'Popunjeno', 'Cijena noći', 'Noći', 'Direktno', 'Provizija']}
          rows={months.filter((month) => `${month}-01` < data.today || month === monthOf(data.today)).map((month) => {
            const r = doneIn(data, monthRange(month), apartmentId)
            return [
              <Link key="m" href={href({ period: month })} scroll={false}>{monthName(month).split(' ')[0]}</Link>,
              <b key="r">{money(r.revenue)}</b>, percent(r.occupancy), money(r.nightPrice), r.nights, percent(r.directShare), money(r.commission),
            ]
          })} />
      </section>
    </>
  )
}

const groupLines = (report: Report, money: View['money']) =>
  GROUP_ORDER.filter((group) => report.byGroup[group] > 0).map((group) => `${GROUPS[group].label}: ${money(report.byGroup[group])}`)

const Ahead = () => <span><i className="dot" style={{ background: '#d3cbbb' }} />Upisano unaprijed</span>

/** First column is text, the others are numbers. */
function Table({ head, rows, foot }: { head: string[]; rows: React.ReactNode[][]; foot?: React.ReactNode[] }) {
  return (
    <div className="scroll">
      <table className="tab">
        <thead><tr>{head.map((text, i) => <th key={text} scope="col" className={i ? 'r' : undefined}>{text}</th>)}</tr></thead>
        <tbody>{rows.map((cells, r) => <tr key={r}>{cells.map((cell, i) => <td key={i} className={i ? 'r num' : undefined}>{cell}</td>)}</tr>)}</tbody>
        {foot && <tfoot><tr>{foot.map((cell, i) => <td key={i} className={i ? 'r num' : undefined}>{cell}</td>)}</tr></tfoot>}
      </table>
    </div>
  )
}

// --- Days ----------------------------------------------------------------------

const RAMP = ['#efeae0', '#ecd58b', '#c9a227', '#6f5410']

function Days({ data, period, apartmentId, currency, money, href, daysMonth }: View) {
  const report = doneIn(data, period, apartmentId)
  const apartments = data.apartments.filter((a) => !apartmentId || a.id === apartmentId)
  const { from, to } = monthRange(daysMonth)
  const none = { DIRECT: 0, BOOKING: 0, AIRBNB: 0, OTHER: 0 }

  // Who is where on every night of the year
  const guests = new Map<string, (typeof data.stays)[number]>()
  for (const stay of data.stays) {
    if (stay.to <= `${period.year}-01-01` || stay.from > `${period.year}-12-31`) continue
    for (const night of eachNight(stay.from, stay.to)) guests.set(`${stay.apartmentId} ${night}`, stay)
  }
  const isClosed = (id: string, night: string) => data.blocks.some((b) => b.apartmentId === id && b.from <= night && night < b.to)

  return (
    <>
      <section className="card">
        <h2>{period.year}. na jednom pogledu</h2>
        <p className="mut para">Red je mjesec, polje je noć. {apartmentId ? 'Boja pokazuje izvor.' : 'Tamnije znači više zauzetih apartmana.'}</p>
        <YearGrid
          label={`Popunjenost po danima, ${period.year}.`}
          rows={monthsOf(period.year).map((month) => {
            const range = monthRange(month)
            return {
              month, label: monthShort(month),
              cells: eachNight(range.from, range.to).map((night) => {
                const stays = apartments.map((a) => guests.get(`${a.id} ${night}`))
                const taken = stays.filter(Boolean).length
                const free = night >= data.today && taken === 0
                const shade = RAMP[taken === 0 ? 0 : Math.max(1, Math.round((taken / apartments.length) * 3))]
                return {
                  outline: free,
                  color: free ? '#fff' : apartmentId && stays[0] ? GROUPS[getChannel(stays[0].channel).group].color : shade,
                  tip: [longDay(night), ...apartments.map((a, i) => {
                    const stay = stays[i]
                    if (!stay) return `${a.name}: ${isClosed(a.id, night) ? 'zatvoreno' : night >= data.today ? 'slobodno' : 'nije rezervisano'}`
                    return `${a.name}: ${getChannel(stay.channel).label}, ${stay.total === null ? 'nema cijene' : money(stay.total / nightsOf(stay.from, stay.to))}`
                  })],
                }
              }),
            }
          })}
        />
        {apartmentId ? <Legend><span><i className="dot" style={{ background: RAMP[0] }} />Nije rezervisano</span></Legend> : (
          <p className="legend">{['Prazno', 'Dio apartmana', 'Većina', 'Sve puno'].map((text, i) => <span key={text}><i className="dot" style={{ background: RAMP[i] }} />{text}</span>)}</p>
        )}
      </section>

      <section className="card">
        <div className="head tight"><h2>Zarada po danima</h2><MonthSteps month={daysMonth} href={(month) => href({ days: month })} /></div>
        <Columns
          label={`Zarada po danima, ${monthName(daysMonth)}`} currency={currency} height={230} labelEvery={5}
          rows={eachNight(from, to).map((night): ColumnRow => {
            const r = reportOf(data, { from: night, to: addDays(night, 1) }, apartmentId)
            const future = night >= data.today
            return {
              key: night, label: String(Number(night.slice(8))), groups: future ? none : r.byGroup, ahead: future ? r.revenue : 0,
              tip: [`${longDay(night).replace(/ \d{4}\.$/, '')}: ${money(r.revenue)}`, ...r.bySource.map((s) => `${getChannel(s.channel).label}: ${money(s.revenue)}`)],
            }
          })}
        />
        <Legend><Ahead /></Legend>
      </section>

      <section className="card">
        <h2>Dani u sedmici</h2>
        <p className="mut para">Koliko su popunjene noći {period.name} i po kojoj cijeni.</p>
        <Bars rows={report.byWeekday.map((d) => ({ label: WEEKDAYS[d.weekday - 1], value: d.occupancy, text: percent(d.occupancy), note: d.nights ? money(d.nightPrice) : 'nema' }))} />
      </section>
    </>
  )
}

// --- Guests --------------------------------------------------------------------

function Guests({ data, period, apartmentId, money }: View) {
  const r = doneIn(data, period, apartmentId)
  const top = r.bySource[0]?.revenue || 1
  const direct = r.byFound.reduce((sum, row) => sum + row.stays, 0)
  const spread = (buckets: Bucket[]) => {
    const all = buckets.reduce((sum, b) => sum + b.count, 0) || 1
    return <Bars rows={buckets.map((b) => ({ label: b.label, value: b.count, text: percent(b.count / all) }))} />
  }
  if (r.stays === 0) return <section className="card"><p>Za ovaj period još nema boravaka.</p></section>
  return (
    <>
      <section className="card">
        <h2>Kako rezervišu</h2>
        <div className="scroll">
          <table className="tab">
            <thead><tr><th>Izvor</th><th>Udio u zaradi</th>{['Zarada', 'Ostaje po noći', 'Rezervacija', 'Noći', 'Boravak', 'Otkazano'].map((t) => <th key={t} className="r">{t}</th>)}</tr></thead>
            <tbody>
              {r.bySource.map((s) => {
                const channel = getChannel(s.channel)
                const { color } = GROUPS[channel.group]
                return (
                  <tr key={s.channel}>
                    <td><span className="tag"><i className="dot" style={{ background: color }} />{channel.label}</span></td>
                    <td><span className="share"><i style={{ background: color, width: `calc(var(--w,96px)*${(s.revenue / top).toFixed(3)})` }} />{percent(s.share)}</span></td>
                    <td className="r num"><b>{money(s.revenue)}</b></td><td className="r num">{money(s.netPerNight)}</td><td className="r num">{s.stays}</td>
                    <td className="r num">{s.nights}</td><td className="r num">{decimal(s.averageStay)}</td><td className="r num">{percent(s.cancelled / Math.max(1, s.stays + s.cancelled))}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {direct > 0 && (
        <section className="card">
          <h2>Gdje nas nalaze direktni gosti</h2>
          <p className="mut para">Od {sentence(`${plural(direct, 'direktne rezervacije', 'direktne rezervacije', 'direktnih rezervacija')} ${period.name}`)}</p>
          <Bars color={GROUPS.DIRECT.color} rows={r.byFound.map((f) => ({ label: foundLabel(f.foundVia), value: f.revenue, text: money(f.revenue), note: plural(f.stays, 'gost', 'gosta', 'gostiju') }))} />
          {r.diverted.stays > 0 && (
            <p className="strip">Vidjeli su nas na Bookingu ili Airbnbu, a rezervisali direktno: <b>{plural(r.diverted.stays, 'gost', 'gosta', 'gostiju')}, {money(r.diverted.revenue)}</b>. Booking bi od toga uzeo {money((r.diverted.revenue * data.rates.booking) / 100)}.</p>
          )}
        </section>
      )}

      <section className="card">
        <h2>Države gostiju</h2>
        {r.byCountry.length === 0 ? <p className="para">Države još nisu upisane.</p> : (
          <Table head={['Država', 'Noći', 'Zarada', 'Boravak', 'Rezerviše unaprijed']}
            rows={r.byCountry.map((c) => [countryName(c.country), <b key="n">{c.nights}</b>, money(c.revenue), decimal(c.averageStay), c.leadDays === null ? 'nema' : countDays(c.leadDays)])} />
        )}
      </section>
      <div className="two">
        <section className="card"><h2>Koliko ostaju</h2>{spread(r.stayLengths)}</section>
        <section className="card"><h2>Koliko unaprijed rezervišu</h2>{r.leadDays === null ? <p className="para">Još nema podataka.</p> : spread(r.leadTimes)}</section>
      </div>
    </>
  )
}

// --- What next -------------------------------------------------------------------

function NextSteps({ data, apartmentId, currency, money }: View) {
  const { today, stays, blocks } = data
  const apartments = data.apartments.filter((a) => !apartmentId || a.id === apartmentId)
  const apartmentIds = apartments.map((a) => a.id)
  const look = (days: number) => buildOutlook({ today, days, apartmentIds, stays, blocks })
  const advice = buildAdvice({
    today, apartmentIds, stays, blocks, currency, apartmentName: (id) => apartments.find((a) => a.id === id)?.name ?? '',
    recent: reportOf(data, { from: addDays(today, -90), to: today }, apartmentId), year: reportOf(data, { from: addDays(today, -365), to: today }, apartmentId),
  })
  const month = look(30)
  return (
    <>
      <section className="card">
        <h2>Prijedlozi</h2>
        <p className="mut para">Izračunato iz ovih podataka. Odluka je uvijek vaša.</p>
        {advice.length === 0 && <p>Za prijedloge treba još podataka. Prvi se pojave čim ima dovoljno rezervacija.</p>}
        <ul className="advice">
          {advice.map((item) => (
            <li key={item.id}><h3>{item.title}</h3><p className="mut">{item.why}</p><p className="todo-line"><ChevronRight size={20} /><span>{item.todo}</span></p></li>
          ))}
        </ul>
      </section>
      <section className="figs three">
        {([[14, 'Naredne dvije sedmice'], [30, 'Narednih 30 dana'], [90, 'Narednih 90 dana']] as const).map(([days, label]) => {
          const o = look(days)
          return (
            <div key={days}>
              <span className="mut">{label}</span><strong>{percent(o.occupancy)}</strong>
              <span className="track"><i style={{ width: percent(o.occupancy), background: '#86650d' }} /></span>
              <span className="small">Slobodno {countNights(o.available - o.nights)}, upisano {money(o.revenue)}</span>
            </div>
          )
        })}
      </section>
      <section className="card">
        <h2>Slobodni termini, narednih 30 dana</h2>
        {apartments.map((a) => {
          const free = month.free.filter((f) => f.apartmentId === a.id)
          return (
            <div key={a.id}>
              <h3 className="gap">{a.name}</h3>
              <p className="chips-line">
                {free.length === 0 && 'Sve je puno.'}
                {free.map((f) => <span key={f.from} className={f.orphan ? 'hot' : undefined}>{nightsText(f.from, f.to)}{f.orphan ? ', kratka rupa' : `, ${countNights(f.nights)}`}</span>)}
              </p>
            </div>
          )
        })}
        <p className="strip">Zadnjih 7 dana: {month.lastWeek.stays ? <b>{countBookings(month.lastWeek.stays)}, {countNights(month.lastWeek.nights)}, {money(month.lastWeek.revenue)}</b> : 'nema novih rezervacija'}.</p>
      </section>
    </>
  )
}

// --- Settlement --------------------------------------------------------------------

async function Settlement({ data, period, apartmentId, currency, href, historyLimit }: View) {
  const { settings, rates, today } = data
  // This is what gets paid, so cents are shown and the amounts add up.
  const money = (eur: number) => formatMoney(eur, currency, { cents: true })
  const history = await prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: historyLimit + 1 })
  const report = doneIn(data, period, apartmentId)
  const rate = `${String(settings.partnerRate).replace('.', ',')}%`
  const viaBooking = (report.partnerBase * rates.booking) / 100
  const months = monthsOf(period.year).map((month) => ({ month, r: doneIn(data, monthRange(month), apartmentId) })).filter(({ r }) => r.partnerBase > 0)
  const end = period.to > today ? today : period.to
  const stays = data.stays
    .filter((s) => countsForPartner(s) && s.total !== null && s.from < end && s.to > period.from && (!apartmentId || s.apartmentId === apartmentId))
    .map((s) => ({ ...s, part: (s.total! * nightsOf(s.from > period.from ? s.from : period.from, s.to < end ? s.to : end)) / nightsOf(s.from, s.to) }))
    .reverse()
  const name = (id: string) => data.apartments.find((a) => a.id === id)?.name ?? ''

  return (
    <>
      {settings.partnerRate > 0 ? (
        <section className="deal">
          <h2>Dogovoreni dio{settings.partnerName && `, ${settings.partnerName}`}: {rate} od direktnih rezervacija</h2>
          <strong>{money(report.partnerAmount)}</strong>
          <p>Direktna zarada {period.name}: {money(report.partnerBase)}. Preko Bookinga bi provizija bila {money(viaBooking)}, pa vlasniku ostaje {money(viaBooking - report.partnerAmount)} više.</p>
          <p className="mut">Računaju se samo noći do jučer. Svaka noć nosi isti dio cijene.</p>
        </section>
      ) : (
        <section className="card question"><h2>Dogovoreni procenat nije upisan</h2><p className="para">Upišite ga jednom u postavkama, pa se obračun direktnih rezervacija pravi sam.</p><Link className="btn main" href="/admin/settings#evidencija">Otvori postavke</Link></section>
      )}

      <div className="two">
        <section className="card">
          <h2>Direktno po mjesecima</h2>
          {months.length === 0 ? <p className="para">Još nema direktnih boravaka.</p> : (
            <Table head={['Mjesec', 'Direktna zarada', ...(settings.partnerRate > 0 ? [rate] : [])]}
              rows={months.map(({ month, r }) => [monthName(month).split(' ')[0], money(r.partnerBase), ...(settings.partnerRate > 0 ? [<b key="p">{money(r.partnerAmount)}</b>] : [])])}
              foot={[`${period.year}.`, money(months.reduce((sum, { r }) => sum + r.partnerBase, 0)), ...(settings.partnerRate > 0 ? [money(months.reduce((sum, { r }) => sum + r.partnerAmount, 0))] : [])]} />
          )}
        </section>
        <section className="card" id="historija">
          <h2>Historija izmjena</h2>
          <p className="mut small para">Svaki unos i svaka promjena ostaju zapisani. Niko ih ne može obrisati.</p>
          <HistoryList lines={history.slice(0, historyLimit)} empty="Još nema zapisa." />
          {history.length > historyLimit && <Link className="btn small soft" href={href({ history: String(historyLimit + 200) })} scroll={false}>Pokaži starije</Link>}
        </section>
      </div>

      <section className="card">
        <div className="head tight">
          <h2>Sve direktne rezervacije</h2>
          <a className="btn small" href={`/admin/export?from=${period.from}&to=${period.to}${apartmentId ? `&apartment=${apartmentId}` : ''}`}>Preuzmi sve za Excel</a>
        </div>
        {stays.length === 0 ? <p>Za ovaj period nema direktnih boravaka.</p> : (
          <div className="scroll">
            <table className="tab deals">
              <thead><tr><th>Boravak</th><th>Apartman</th><th>Rezervisao</th><th>Našao nas</th><th className="r">Iznos</th>{settings.partnerRate > 0 && <th className="r">{rate}</th>}</tr></thead>
              <tbody>
                {stays.map((s) => (
                  <tr key={s.id}>
                    <td className="num"><Link href={`/admin/bookings/${s.id}`}>{stayTextWithYear(s.from, s.to)}</Link></td>
                    <td className="num">{name(s.apartmentId)}</td><td>{getChannel(s.channel).label}</td><td data-label="Našao nas: ">{foundLabel(s.foundVia)}</td>
                    <td className="r num">{money(s.part)}</td>{settings.partnerRate > 0 && <td className="r num" data-label={`${rate}: `}>{money((s.part * settings.partnerRate) / 100)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
