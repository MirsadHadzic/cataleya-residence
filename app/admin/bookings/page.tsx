// app/admin/bookings/page.tsx
// All reservations with filters, dates closed by the host, and the history of all changes.
export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { Plus } from 'lucide-react'
import { CloseDatesForm, OpenDatesButton } from '@/components/admin/record/Buttons'
import { Filters } from '@/components/admin/record/Filters'
import { HistoryList } from '@/components/admin/record/HistoryList'
import { StayRow } from '@/components/admin/record/StayRow'
import { loadAdminData } from '@/lib/adminData'
import { isOwner, verifyStaffSession } from '@/lib/auth'
import { GROUPS, GROUP_ORDER, getChannel } from '@/lib/channels'
import { addMonths, countBookings, isMonthKey, monthName, monthOf, monthRange, stayText, stayTextWithYear } from '@/lib/dates'
import { readHistory } from '@/lib/record'

export default async function BookingsPage({ searchParams }: {
  searchParams: Promise<{ month?: string; apartment?: string; group?: string; history?: string }>
}) {
  const [{ role }, query, data] = await Promise.all([verifyStaffSession(), searchParams, loadAdminData()])
  const owner = isOwner(role)
  const historyLimit = Math.min(1000, Number(query.history) || 15)
  const history = owner ? await readHistory({ take: historyLimit + 1 }) : []
  const thisMonth = monthOf(data.today)
  const month = query.month === 'all' ? 'all' : isMonthKey(query.month) ? query.month : thisMonth
  const range = month === 'all' ? null : monthRange(month)
  const name = (id: string) => data.apartments.find((a) => a.id === id)?.name ?? ''

  // From the month of the first reservation to half a year ahead.
  const first = [data.stays[0]?.from ?? data.today, data.settings.trackFrom, data.today].map(monthOf).sort()[0]
  const months: string[] = []
  for (let m = [addMonths(thisMonth, 6), first].sort().at(-1)!; m >= first && months.length < 60; m = addMonths(m, -1)) months.push(m)

  const stays = data.stays.filter((stay) =>
    (!range || (stay.to > range.from && stay.from < range.to)) &&
    (!query.apartment || stay.apartmentId === query.apartment) &&
    (!query.group || getChannel(stay.channel).group === query.group)).reverse()
  const blocks = data.blocks.filter((block) => block.to > data.today)
  const file = new URLSearchParams({
    from: range?.from ?? `${first}-01`, to: range?.to ?? `${addMonths(months[0], 24)}-01`,
    ...(query.apartment ? { apartment: query.apartment } : {}), ...(query.group ? { group: query.group } : {}),
  })

  return (
    <div className="adm">
      <div className="head">
        <h1>Rezervacije</h1>
        <Link className="btn gold tall" href="/admin/bookings/new"><Plus size={20} />Nova rezervacija</Link>
      </div>
      <div className="stack">
        <Filters filters={[
          { name: 'month', label: 'Mjesec', value: month, options: [['all', 'Svi mjeseci'], ...months.map((m) => [m, monthName(m)] as [string, string])] },
          { name: 'apartment', label: 'Apartman', value: query.apartment ?? '', options: [['', 'Svi apartmani'], ...data.apartments.map((a) => [a.id, a.name] as [string, string])] },
          { name: 'group', label: 'Izvor', value: query.group ?? '', options: [['', 'Svi izvori'], ...GROUP_ORDER.map((g) => [g, GROUPS[g].label] as [string, string])] },
        ]} />
        <section className="card rows">
          <div className="head tight">
            <p className="mut small">{countBookings(stays.length)}</p>
            {owner && stays.length > 0 && <a className="btn small" href={`/admin/export?${file}`}>Preuzmi za Excel</a>}
          </div>
          {stays.length === 0 && <p className="para">Nema rezervacija za ovaj izbor.</p>}
          {stays.map((stay) => <StayRow key={stay.id} stay={stay} apartment={name(stay.apartmentId)} withYear={month === 'all'} />)}
        </section>

        {owner && (
          <div className="two">
            <section className="card">
              <h2>Zatvori datume</h2>
              <p className="mut para">Za renoviranje ili vlastiti boravak. Datumi se zatvaraju na sajtu i na povezanim platformama.</p>
              <CloseDatesForm apartments={data.apartments.map(({ id, name: label }) => ({ id, name: label }))} />
            </section>
            <section className="card">
              <h2>Zatvoreni datumi</h2>
              {blocks.length === 0 && <p className="para">Nema zatvorenih datuma.</p>}
              {blocks.map((block) => (
                <div key={block.id} className="plat">
                  <span><b>{name(block.apartmentId)}</b><br /><span className="mut small">{stayTextWithYear(block.from, block.to)} {block.reason}</span></span>
                  <OpenDatesButton id={block.id} label={`${name(block.apartmentId)}, ${stayText(block.from, block.to)}`} />
                </div>
              ))}
            </section>
            <section className="card" id="historija">
              <h2>Historija izmjena</h2>
              <p className="mut small para">Svaki unos i svaka promjena rezervacija ostaju zapisani. Niko ih ne može obrisati.</p>
              <HistoryList lines={history.slice(0, historyLimit)} empty="Još nema zapisa." />
              {history.length > historyLimit && <Link className="btn small soft" href={`/admin/bookings?${new URLSearchParams({ ...query, history: String(historyLimit + 200) })}`} scroll={false}>Pokaži starije</Link>}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
