// app/admin/bookings/page.tsx
// All reservations with filters, and dates closed by the host.
export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { Lock, Plus } from 'lucide-react'
import { CloseDatesForm, OpenDatesButton } from '@/components/admin/record/Buttons'
import { Filters } from '@/components/admin/record/Filters'
import { money } from '@/components/admin/record/format'
import { loadAdminData } from '@/lib/adminData'
import { verifyStaffSession } from '@/lib/auth'
import { GROUPS, GROUP_ORDER, getChannel } from '@/lib/channels'
import { countryName } from '@/lib/countries'
import { addMonths, countBookings, countNights, isMonthKey, monthName, monthOf, monthRange, nightsOf, stayText, stayTextWithYear } from '@/lib/dates'

export default async function BookingsPage({ searchParams }: {
  searchParams: Promise<{ month?: string; apartment?: string; group?: string }>
}) {
  const [{ role }, query, data] = await Promise.all([verifyStaffSession(), searchParams, loadAdminData()])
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
          <p className="mut small">{countBookings(stays.length)}</p>
          {stays.length === 0 && <p className="para">Nema rezervacija za ovaj izbor.</p>}
          {stays.map((stay) => {
            const channel = getChannel(stay.channel)
            return (
              <Link key={stay.id} className="row" href={`/admin/bookings/${stay.id}`}>
                <span className="tag"><i className="dot" style={{ background: GROUPS[channel.group].color }} />{channel.label}{stay.locked && <Lock aria-label="zaključano" />}</span>
                <span><b>{name(stay.apartmentId)}</b><br /><span className="mut small">{month === 'all' ? stayTextWithYear(stay.from, stay.to) : stayText(stay.from, stay.to)}, {countNights(nightsOf(stay.from, stay.to))}</span></span>
                <span className="mut">{stay.guest || 'ime nije upisano'}{stay.country && `, ${countryName(stay.country)}`}</span>
                <span className="num"><b className={stay.total === null ? 'red' : undefined}>{stay.total === null ? 'nema cijene' : money(stay.total)}</b></span>
              </Link>
            )
          })}
        </section>

        {role === 'ADMIN' && (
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
          </div>
        )}
      </div>
    </div>
  )
}
