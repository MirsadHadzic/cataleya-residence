// app/admin/settlement/page.tsx
// Commissions, the agreed percentage and what is left: only with the password of this page
// (lib/partnerAccess.ts). The other pages are without them. Every number comes from lib/report.ts.
export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Lock } from 'lucide-react'
import { PartnerPasswordForm } from '@/components/admin/PartnerPasswordForm'
import { Figures } from '@/components/admin/record/Figures'
import { CurrencyFilter, DateRange, Filters } from '@/components/admin/record/Filters'
import { HistoryList } from '@/components/admin/record/HistoryList'
import { RatesForm } from '@/components/admin/record/RatesForm'
import { Table } from '@/components/admin/record/Table'
import { loadAdminData } from '@/lib/adminData'
import { buildAdvice } from '@/lib/advice'
import { doneIn, monthsOf, readPeriod, reportFilters, reportOf } from '@/lib/analyticsView'
import { getRole } from '@/lib/auth'
import { GROUPS, foundLabel, getChannel } from '@/lib/channels'
import { addDays, monthName, monthRange, nightsOf, stayTextWithYear } from '@/lib/dates'
import { formatMoney, type Currency } from '@/lib/money'
import { MIN_PASSWORD, PARTNER_USER, partnerPasswordIsSet } from '@/lib/partnerAccess'
import { getReportSettings, readHistory } from '@/lib/record'
import { countsForPartner } from '@/lib/report'

type Query = Partial<Record<'period' | 'from' | 'to' | 'apartment' | 'currency' | 'history', string>>

export default async function SettlementPage({ searchParams }: { searchParams: Promise<Query> }) {
  const role = await getRole()
  if (role !== 'PARTNER') {
    if (role !== 'ADMIN' || (await partnerPasswordIsSet())) redirect('/admin')
    return (
      <div className="adm">
        <div className="head"><h1>Izaberite lozinku</h1></div>
        <section className="card narrow">
          <p>Ova stranica ima svoju lozinku. Bira se samo jednom, a poslije toga stranicu otvara samo onaj ko je zna.</p>
          <p className="para">Ubuduće se prijavite kao korisnik <b>{PARTNER_USER}</b> s ovom lozinkom. Zapišite je, jer se ne može pročitati ni poslati mailom.</p>
          <PartnerPasswordForm user={PARTNER_USER} minLength={MIN_PASSWORD} />
        </section>
      </div>
    )
  }
  const query = await searchParams
  const historyLimit = Math.min(1000, Number(query.history) || 20)
  const [data, settings, history] = await Promise.all([
    loadAdminData(new Date(), { settlement: true }), getReportSettings(), readHistory({ take: historyLimit + 1, settlement: true }),
  ])
  const { rates, today } = data
  const period = readPeriod(query, today)
  const apartmentId = data.apartments.find((a) => a.id === query.apartment)?.id
  const currency: Currency = query.currency === 'BAM' ? 'BAM' : 'EUR'
  // This is what gets paid, so cents are shown and the amounts add up.
  const money = (eur: number) => formatMoney(eur, currency, { cents: true })

  const report = doneIn(data, period, apartmentId)
  const agreed = settings.partnerRate > 0
  const rate = `${String(settings.partnerRate).replace('.', ',')}%`
  const viaBooking = (report.partnerBase * rates.booking) / 100
  const months = monthsOf(period.year).map((month) => ({ month, r: doneIn(data, monthRange(month), apartmentId) })).filter(({ r }) => r.partnerBase > 0)
  const end = period.to > today ? today : period.to
  const stays = data.stays
    .filter((s) => countsForPartner(s) && s.total !== null && s.from < end && s.to > period.from && (!apartmentId || s.apartmentId === apartmentId))
    .map((s) => ({ ...s, part: (s.total! * nightsOf(s.from > period.from ? s.from : period.from, s.to < end ? s.to : end)) / nightsOf(s.from, s.to) }))
    .reverse()
  const name = (id: string) => data.apartments.find((a) => a.id === id)?.name ?? ''
  const last = (days: number) => reportOf(data, { from: addDays(today, -days), to: today }, apartmentId)
  const directValue = buildAdvice({
    today, apartmentIds: apartmentId ? [apartmentId] : data.apartments.map((a) => a.id), stays: data.stays, blocks: data.blocks, currency,
    apartmentName: name, recent: last(90), year: last(365),
  }).find((item) => item.id === 'DIRECT_VALUE')

  return (
    <div className="adm">
      <div className="head filters">
        <h1>Obračun</h1>
        <Filters filters={reportFilters(data, period, apartmentId)} />
        <CurrencyFilter value={currency} />
      </div>
      {period.kind === 'custom' && <DateRange key={`${period.from} ${period.to}`} from={period.from} to={period.to} />}
      <div className="stack">
        <p className="lock"><Lock size={20} /><span>Ovu stranicu otvara samo vaša prijava. Na ostalim stranicama nema provizija ni dogovorenog dijela.</span></p>

        {agreed ? (
          <section className="deal">
            <h2>Dogovoreni dio{settings.partnerName && `, ${settings.partnerName}`}: {rate} od direktnih rezervacija</h2>
            <strong>{money(report.partnerAmount)}</strong>
            <p>Direktna zarada {period.name}: {money(report.partnerBase)}. Preko Bookinga bi provizija bila {money(viaBooking)}, pa vlasniku ostaje {money(viaBooking - report.partnerAmount)} više.</p>
            <p className="mut">Računaju se samo noći do jučer. Svaka noć nosi isti dio cijene.</p>
          </section>
        ) : (
          <section className="card question"><h2>Dogovoreni procenat nije upisan</h2><p className="para">Upišite ga jednom, pa se obračun direktnih rezervacija pravi sam.</p><Link className="btn main" href="#procenti">Upiši procente</Link></section>
        )}

        <Figures className="three" items={[
          { label: 'Zarada', value: money(report.revenue) },
          { label: 'Provizija platformi', hint: report.commissionEstimated ? 'dio je računat po procentu' : undefined, value: money(report.commission) },
          { label: 'Ostaje vlasniku', hint: agreed ? `poslije provizije i dogovorenih ${rate}` : 'poslije provizije', value: money(report.net) },
        ]} />

        <div className="two origins">
          <section className="card">
            <h2>Direktno po mjesecima</h2>
            {months.length === 0 ? <p className="para">Još nema direktnih boravaka.</p> : (
              <Table head={['Mjesec', 'Direktna zarada', ...(agreed ? [rate] : [])]}
                rows={months.map(({ month, r }) => [monthName(month).split(' ')[0], money(r.partnerBase), ...(agreed ? [<b key="p">{money(r.partnerAmount)}</b>] : [])])}
                foot={[`${period.year}.`, money(months.reduce((sum, { r }) => sum + r.partnerBase, 0)), ...(agreed ? [money(months.reduce((sum, { r }) => sum + r.partnerAmount, 0))] : [])]} />
            )}
          </section>
          <section className="card">
            <h2>Provizija po izvoru</h2>
            {report.bySource.length === 0 ? <p className="para">Za ovaj period još nema boravaka.</p> : (
              <Table head={['Izvor', 'Zarada', 'Provizija', 'Ostaje po noći']}
                rows={report.bySource.map((s) => [
                  <span key="s" className="tag"><i className="dot" style={{ background: GROUPS[getChannel(s.channel).group].color }} />{getChannel(s.channel).label}</span>,
                  money(s.revenue), money(s.commission), <b key="n">{money(s.netPerNight)}</b>,
                ])} />
            )}
            {directValue && <p className="strip"><b>{directValue.title}.</b> {directValue.why}</p>}
          </section>
        </div>

        <section className="card">
          <div className="head tight">
            <h2>Sve direktne rezervacije</h2>
            <a className="btn small" href={`/admin/export?settlement=1&from=${period.from}&to=${period.to}${apartmentId ? `&apartment=${apartmentId}` : ''}`}>Preuzmi obračun za Excel</a>
          </div>
          {stays.length === 0 ? <p>Za ovaj period nema direktnih boravaka.</p> : (
            <div className="scroll">
              <table className="tab deals">
                <thead><tr><th>Boravak</th><th>Apartman</th><th>Rezervisao</th><th>Našao nas</th><th className="r">Iznos</th>{agreed && <th className="r">{rate}</th>}</tr></thead>
                <tbody>
                  {stays.map((s) => (
                    <tr key={s.id}>
                      <td className="num"><Link href={`/admin/bookings/${s.id}`}>{stayTextWithYear(s.from, s.to)}</Link></td>
                      <td className="num">{name(s.apartmentId)}</td><td>{getChannel(s.channel).label}</td><td data-label="Našao nas: ">{foundLabel(s.foundVia)}</td>
                      <td className="r num">{money(s.part)}</td>{agreed && <td className="r num" data-label={`${rate}: `}>{money((s.part * settings.partnerRate) / 100)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="two">
          <section className="card" id="procenti">
            <h2>Procenti</h2>
            <RatesForm
              key={settings.updatedAt.toISOString()}
              rates={{ bookingRate: settings.bookingRate, airbnbRate: settings.airbnbRate, otherRate: settings.otherRate, partnerRate: settings.partnerRate, partnerName: settings.partnerName }}
            />
          </section>
          <section className="card">
            <h2>Historija procenata</h2>
            <HistoryList lines={history.slice(0, historyLimit)} empty="Procenti još nisu mijenjani." />
            {history.length > historyLimit && <Link className="btn small soft" href={`/admin/settlement?${new URLSearchParams({ ...query, history: String(historyLimit + 200) })}`} scroll={false}>Pokaži starije</Link>}
          </section>
        </div>
      </div>
    </div>
  )
}
