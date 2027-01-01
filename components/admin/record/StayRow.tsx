// components/admin/record/StayRow.tsx
// One reservation in a list: how it was booked, where and when, who it is, and the price.
import Link from 'next/link'
import { Lock } from 'lucide-react'
import type { AdminStay } from '@/lib/adminData'
import { GROUPS, foundLabel, getChannel } from '@/lib/channels'
import { countryName } from '@/lib/countries'
import { countNights, nightsOf, stayText, stayTextWithYear } from '@/lib/dates'
import { money } from './format'

export function StayRow({ stay, apartment, withYear = false }: { stay: AdminStay; apartment: string; withYear?: boolean }) {
  const channel = getChannel(stay.channel)
  const nights = nightsOf(stay.from, stay.to)
  return (
    <Link className="row" href={`/admin/bookings/${stay.id}`}>
      <span>
        <span className="tag"><i className="dot" style={{ background: GROUPS[channel.group].color }} />{channel.label}{stay.locked && <Lock aria-label="zaključano" />}</span>
        {channel.kind === 'DIRECT' && <><br /><span className="mut small">{stay.foundVia ? foundLabel(stay.foundVia) : 'ne piše gdje nas je našao'}</span></>}
      </span>
      <span><b>{apartment}</b><br /><span className="mut small">{withYear ? stayTextWithYear(stay.from, stay.to) : stayText(stay.from, stay.to)}, {countNights(nights)}</span></span>
      <span>{stay.guest || <span className="mut">ime nije upisano</span>}<br /><span className="mut small">{stay.country ? countryName(stay.country) : 'država nije upisana'}</span></span>
      <span className="num">
        {stay.total === null ? <b className="red">nema cijene</b> : <><b>{money(stay.total)}</b><br /><span className="mut small">{money(stay.total / nights)} po noći</span></>}
      </span>
    </Link>
  )
}
