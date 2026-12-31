// components/admin/record/Ledger.tsx
// Daily record of a month: a row for every day, a column for every apartment, stays as blocks.
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react'
import { GROUPS, GROUP_ORDER, getChannel } from '@/lib/channels'
import { addMonths, countNights, eachNight, monthName, monthRange, nightsOf, weekdayShort } from '@/lib/dates'
import type { AdminData } from '@/lib/adminData'
import { buildSegments } from '@/lib/ledger'
import { money } from './format'

export function Legend({ children }: { children?: React.ReactNode }) {
  return (
    <p className="legend">
      {GROUP_ORDER.map((group) => (
        <span key={group}><i className="dot" style={{ background: GROUPS[group].color }} />{GROUPS[group].label}</span>
      ))}
      {children}
    </p>
  )
}

export function MonthSteps({ month, href }: { month: string; href: (month: string) => string }) {
  return (
    <div className="mon">
      <Link className="step" href={href(addMonths(month, -1))} scroll={false} aria-label="Prethodni mjesec"><ChevronLeft size={20} /></Link>
      <b>{monthName(month)}</b>
      <Link className="step" href={href(addMonths(month, 1))} scroll={false} aria-label="Sljedeći mjesec"><ChevronRight size={20} /></Link>
    </div>
  )
}

export function Ledger({ data, month }: { data: AdminData; month: string }) {
  const { from, to } = monthRange(month)
  const cells = new Map<string, React.ReactNode>()

  for (const apartment of data.apartments) {
    const segments = buildSegments({
      from, to, today: data.today, trackFrom: data.settings.trackFrom,
      stays: data.stays.filter((stay) => stay.apartmentId === apartment.id),
      blocks: data.blocks.filter((block) => block.apartmentId === apartment.id),
      emptyNights: data.emptyNights.get(apartment.id) ?? new Set(),
    })
    for (const { state, stay, block, ...range } of segments) {
      const rows = nightsOf(range.from, range.to)
      const query = `apartment=${apartment.id}&from=${range.from}`
      let cell: React.ReactNode
      if (state === 'RESERVED' && stay) {
        const channel = getChannel(stay.channel)
        cell = (
          <Link href={`/admin/bookings/${stay.id}`} className={`blk ${channel.group}`}>
            <span className="t">
              {channel.label}
              {stay.locked && <Lock aria-label="zaključano" />}
              {rows === 1 && stay.total !== null && <span className="p">{money(stay.total)}</span>}
            </span>
            {rows > 1 && (
              <span className="s">
                {stay.guest && <>{stay.guest}<br /></>}
                {stay.total === null ? <b className="red">nema cijene</b> : money(stay.total)}
              </span>
            )}
          </Link>
        )
      } else if (state === 'BLOCKED') {
        cell = <span className="blk CLOSED"><span className="t">Zatvoreno</span>{rows > 1 && block?.reason && <span className="s">{block.reason}</span>}</span>
      } else if (state === 'EMPTY') {
        cell = <Link href={`/admin/nights?${query}&to=${range.to}`} className="blk EMPTY"><span className="t">Nije rezervisano</span></Link>
      } else if (state === 'OPEN') {
        cell = <Link href={`/admin/nights?${query}&to=${range.to}`} className="blk OPEN"><span className="t">Popuni</span><span className="s">{countNights(rows)}</span></Link>
      } else if (range.from < data.settings.trackFrom && range.from < data.today) {
        cell = <span className="blk EMPTY" aria-hidden="true" />
      } else {
        cell = <Link href={`/admin/bookings/new?${query}`} className="blk FREE"><span className="t">slobodno</span></Link>
      }
      cells.set(`${apartment.id} ${range.from}`, <td key={apartment.id} rowSpan={rows}>{cell}</td>)
    }
  }

  return (
    <table className="led">
      <thead>
        <tr><th className="d" scope="col"><span className="hide">Dan</span></th>{data.apartments.map((a) => <th key={a.id} scope="col">{a.name}</th>)}</tr>
      </thead>
      <tbody>
        {eachNight(from, to).map((night) => (
          <tr key={night} className={night === data.today ? 'now' : undefined}>
            <td className="d">{weekdayShort(night)} <b>{Number(night.slice(8))}</b></td>
            {data.apartments.map((a) => cells.get(`${a.id} ${night}`))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
