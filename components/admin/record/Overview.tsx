// components/admin/record/Overview.tsx
// Numbers and guests on the home page: everything entered for the chosen month or year, with the
// guests who have not arrived yet. Only what guests paid; commissions are on the settlement page.
import Link from 'next/link'
import type { AdminData } from '@/lib/adminData'
import { doneIn, readPeriod, reportOf, type Period } from '@/lib/analyticsView'
import { GROUPS, foundLabel, getChannel } from '@/lib/channels'
import { countryName } from '@/lib/countries'
import { countDays } from '@/lib/dates'
import type { OriginRow } from '@/lib/report'
import { Bars, Figures } from './Figures'
import { decimal, money, percent, plural, sentence } from './format'
import { MonthSteps } from './Ledger'
import { StayRow } from './StayRow'
import { Table } from './Table'

const SHOWN = 40
const guests = (n: number) => plural(n, 'gost', 'gosta', 'gostiju')

/** The chosen month, or the whole year of that month. */
export const homePeriod = (data: AdminData, month: string, year: boolean) => readPeriod({ period: year ? month.slice(0, 4) : month }, data.today)

export function Numbers({ data, month, period }: { data: AdminData; month: string; period: Period }) {
  const all = reportOf(data, period)
  const running = period.from < data.today && data.today < period.to
  const year = period.kind === 'year'
  return (
    <section aria-labelledby="brojke">
      <div className="head tight">
        <h2 id="brojke">Zarada i gosti</h2>
        <MonthSteps month={month} href={(value) => `/admin?month=${value}`} />
      </div>
      <nav className="tabs" aria-label="Period">
        <Link href={`/admin?month=${month}`} aria-current={year ? undefined : 'page'} scroll={false}>Mjesec</Link>
        <Link href={`/admin?month=${month}&view=year`} aria-current={year ? 'page' : undefined} scroll={false}>Cijela {month.slice(0, 4)}.</Link>
      </nav>
      <Figures items={[
        { label: 'Zarada', value: money(all.revenue), change: running && <span className="small mut">do jučer {money(doneIn(data, period).revenue)}</span> },
        { label: 'Gosti', hint: 'broj rezervacija', value: String(all.stays) },
        { label: 'Noći', hint: 'sa gostima', value: String(all.nights) },
        { label: 'Popunjenost', hint: year ? 'od svih noći u godini' : 'od svih noći u mjesecu', value: percent(all.occupancy) },
        { label: 'Gost prosječno ostaje', value: all.averageStay ? `${decimal(all.averageStay)} noći` : 'nema' },
        { label: 'Gost prosječno plati', hint: 'cijeli boravak', value: all.stayPrice ? money(all.stayPrice) : 'nema' },
        { label: 'Prosječna cijena noći', value: all.nightPrice ? money(all.nightPrice) : 'nema' },
        { label: 'Rezervišu unaprijed', value: all.leadDays === null ? 'nema' : countDays(Math.round(all.leadDays)) },
      ]} />
      <p className="mut small para">
        Sve što je upisano {sentence(year ? period.name : `za ${period.name}`)}{running && ' Uračunati su i gosti koji tek dolaze.'}
        {all.missingPrice.length > 0 && <b className="red"> Bez cijene: {all.missingPrice.length}. Te rezervacije nisu u zaradi.</b>}
      </p>
    </section>
  )
}

export function Origins({ data, period }: { data: AdminData; period: Period }) {
  const all = reportOf(data, period)
  const when = sentence(period.name)
  const name = (id: string) => data.apartments.find((a) => a.id === id)?.name ?? ''
  const stays = data.stays.filter((stay) => stay.from < period.to && stay.to > period.from).reverse()
  const noCountry = all.stays - all.byCountry.reduce((sum, row) => sum + row.stays, 0)

  if (all.stays === 0) return <section className="card"><h2>Odakle dolaze gosti</h2><p className="para">Još nema upisanih gostiju {sentence(period.kind === 'month' ? `za ${period.name}` : period.name)}</p></section>

  const table = <Row extends OriginRow>(title: string, rows: Row[], label: (row: Row) => React.ReactNode) => (
    <Table head={[title, 'Gosti', 'Prosječno noći', 'Cijena noći', 'Zarada']}
      rows={[...rows].sort((a, b) => b.stays - a.stays || b.revenue - a.revenue).map((row) => [
        label(row), <b key="g">{row.stays}</b>, row.averageStay ? decimal(row.averageStay) : '–', row.nightPrice ? money(row.nightPrice) : '–', money(row.revenue),
      ])} />
  )

  return (
    <>
      <div className="two origins">
        <section className="card">
          <h2>Kako su rezervisali</h2>
          {table('Izvor', all.bySource, (row) => <span className="tag"><i className="dot" style={{ background: GROUPS[getChannel(row.channel).group].color }} />{getChannel(row.channel).label}</span>)}
        </section>
        <section className="card">
          <h2>Gdje su nas našli</h2>
          <p className="mut small">Samo direktni gosti.</p>
          {all.byFound.length === 0 ? <p className="para">Nema direktnih gostiju u ovom periodu.</p> : table('Mjesto', all.byFound, (row) => foundLabel(row.foundVia))}
        </section>
        <section className="card">
          <h2>Iz koje su države</h2>
          {all.byCountry.length > 0 && table('Država', all.byCountry, (row) => countryName(row.country))}
          {noCountry > 0 && <p className="mut small para">Država nije upisana: {guests(noCountry)}.</p>}
        </section>
        <section className="card">
          <h2>Koliko ostaju</h2>
          <Bars rows={all.stayLengths.map(({ label, count }) => ({ label, value: count, text: String(count), note: percent(count / (all.stayLengths.reduce((sum, b) => sum + b.count, 0) || 1)) }))} />
        </section>
      </div>

      <section className="card rows">
        <div className="head tight"><h2>Gosti, {when}</h2><Link className="btn small" href={`/admin/bookings?month=${period.kind === 'month' ? period.from.slice(0, 7) : 'all'}`}>Sve rezervacije</Link></div>
        {stays.slice(0, SHOWN).map((stay) => <StayRow key={stay.id} stay={stay} apartment={name(stay.apartmentId)} withYear={period.kind === 'year'} />)}
        {stays.length > SHOWN && <p className="mut small para">Prikazano je zadnjih {SHOWN} od {stays.length}.</p>}
      </section>
    </>
  )
}
