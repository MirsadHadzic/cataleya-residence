// app/admin/bookings/[id]/page.tsx
// One reservation: facts, price, changes and its history.
export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft, Lock } from 'lucide-react'
import { CancelButtons, NotReservationButton, PriceForm, SendConfirmationButton } from '@/components/admin/record/Buttons'
import { StayForm } from '@/components/admin/record/StayForm'
import { isOwner, verifyStaffSession } from '@/lib/auth'
import { CLEAR_ABOUT_RESERVATIONS } from '@/lib/calendarPlan'
import { channelIsLocked, channelOf, foundLabel, isFromPlatform } from '@/lib/channels'
import { countryName } from '@/lib/countries'
import { countDays, countNights, dayGenitive, monthOf, nightsOf, numericDay, stayTextWithYear, todayKey } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { prisma } from '@/lib/prisma'
import { getReportSettings, rangeOf, readHistory } from '@/lib/record'
import { HistoryList } from '@/components/admin/record/HistoryList'

const STATUS = { PENDING: 'Čeka potvrdu', CONFIRMED: 'Potvrđeno', CANCELLED: 'Otkazano' } as const

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ role }, { id }] = await Promise.all([verifyStaffSession(), params])
  const partner = role === 'PARTNER'
  const [booking, apartments, settings, history, settlementHistory] = await Promise.all([
    prisma.booking.findUnique({ where: { id }, include: { apartment: { select: { name: true } } } }),
    prisma.apartment.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    getReportSettings(),
    readHistory({ bookingId: id, take: 50 }),
    partner ? readHistory({ bookingId: id, take: 50, settlement: true }) : [],
  ])
  if (!booking) notFound()

  const owner = isOwner(role)
  const { from, to } = rangeOf(booking)
  const channel = channelOf(booking)
  const direct = channel.kind === 'DIRECT'
  const platform = isFromPlatform(booking)
  const locked = channelIsLocked(booking)
  const active = booking.status === 'CONFIRMED'
  const nights = nightsOf(from, to)
  const bookedOn = booking.bookedAt ? todayKey(booking.bookedAt) : null
  const total = booking.totalPrice
  const rate = channel.group === 'BOOKING' ? settings.bookingRate : channel.group === 'AIRBNB' ? settings.airbnbRate : settings.otherRate
  const commission = booking.commissionAmount ?? (total === null ? null : (total * rate) / 100)
  const inDeal = direct && booking.partnerShare !== false && settings.partnerRate > 0

  const facts: [string, React.ReactNode][] = [
    ['Stanje', booking.syncState === 'CLOSED_BY_US' ? 'Nije rezervacija, zatvoreni datumi' : booking.syncState === 'MISTAKE' ? 'Pogrešan unos' : STATUS[booking.status]],
    ['Kako je rezervisao', channel.label],
    ...(direct ? [['Gdje nas je našao', foundLabel(booking.foundVia)] as [string, string]] : []),
    ['Gost', booking.guestName || 'nije upisano'],
    ...(booking.guestPhone ? [['Telefon', <a key="t" href={`tel:${booking.guestPhone.replace(/[^\d+]/g, '')}`}>{booking.guestPhone}</a>] as [string, React.ReactNode]] : []),
    ...(booking.guestEmail ? [['Email', <a key="e" href={`mailto:${booking.guestEmail}`}>{booking.guestEmail}</a>] as [string, React.ReactNode]] : []),
    ['Država', countryName(booking.guestCountry)],
    ['Broj gostiju', String(booking.guests)],
    ...(bookedOn && bookedOn <= from ? [['Rezervisano', `${numericDay(bookedOn)} (${nightsOf(bookedOn, from) ? `${countDays(nightsOf(bookedOn, from))} ranije` : 'isti dan'})`] as [string, string]] : []),
    ...(booking.externalRef ? [['Broj rezervacije', booking.externalRef] as [string, string]] : []),
    ...(booking.marketing ? [['Kampanja ili stranica', booking.marketing] as [string, string]] : []),
    ...(total !== null ? [
      ['Cijena', `${formatMoney(total, 'EUR')} (${formatMoney(total, 'BAM')}), po noći ${formatMoney(total / nights)}`] as [string, string],
      ...(partner && !direct && commission !== null ? [['Provizija', `${formatMoney(commission)}${booking.commissionAmount === null ? ` (računato ${String(rate).replace('.', ',')}%)` : ' (iz izvještaja)'}`] as [string, string]] : []),
      ...(partner && inDeal ? [['Dogovoreni dio', `${formatMoney((total * settings.partnerRate) / 100)} (${String(settings.partnerRate).replace('.', ',')}%)`] as [string, string]] : []),
    ] : []),
    ...(booking.notes ? [['Napomena', booking.notes] as [string, string]] : []),
  ]

  return (
    <div className="adm">
      <div className="head">
        <div className="titled">
          <Link className="x" href={`/admin?month=${monthOf(from)}#evidencija`} aria-label="Nazad"><ChevronLeft size={20} /></Link>
          <div><h1>{booking.apartment.name}</h1><p className="mut">{stayTextWithYear(from, to)}, {countNights(nights)}</p></div>
        </div>
      </div>

      <div className="stack narrow">
        <section className="card">
          {locked && (
            <p className="lock"><Lock size={20} />
              <span>{platform ? `Upisano automatski s platforme ${channel.label}. Izvor, apartman i datumi su zaključani.` : 'Gost je poslao zahtjev preko sajta. Izvor je zaključan.'}</span>
            </p>
          )}
          {active && booking.missingSince && (
            <p className="lock warn"><span>{channel.label} više ne prikazuje ovu rezervaciju. Ako gost nije došao ili je otkazao, otkažite je ovdje.</span></p>
          )}
          <dl>{facts.map(([label, value]) => <div key={label} className="line"><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </section>

        {active && (
          <section className="card">
            <h2>{total === null ? 'Upiši ukupnu cijenu' : 'Promijeni cijenu'}</h2>
            {booking.verifiedAt && total !== null
              ? <p className="para">Cijena je iz izvještaja platforme i zaključana je.</p>
              : <PriceForm id={booking.id} label="Ukupna cijena" />}
          </section>
        )}

        {active && (
          <section className="card">
            <details>
              <summary><b>Promijeni podatke</b></summary>
              <StayForm
                key={booking.updatedAt.toISOString()}
                stay={{
                  id: booking.id, apartmentId: booking.apartmentId, from, to, channel: channel.key, foundVia: booking.foundVia, country: booking.guestCountry,
                  guest: booking.guestName, phone: booking.guestPhone, email: booking.guestEmail, guests: booking.guests, notes: booking.notes,
                }}
                apartments={apartments} lockedDates={platform} lockedChannel={locked} direct={direct}
                deal={partner && direct && settings.partnerRate > 0 ? { counts: booking.partnerShare ?? true, rate: settings.partnerRate } : null}
              />
            </details>
            <div className="acts below">
              {(!platform || booking.missingSince) && <CancelButtons id={booking.id} />}
              {owner && direct && booking.guestEmail && to >= todayKey() && <SendConfirmationButton id={booking.id} />}
              {platform && !booking.verifiedAt && booking.externalUid && !CLEAR_ABOUT_RESERVATIONS.has(channel.key) && <NotReservationButton id={booking.id} />}
            </div>
            {platform && !booking.missingSince && <p className="mut small">Otkazuje se na platformi {channel.label}. Kad je tamo otkazana, ovdje nestane sama do {dayGenitive(from)}.</p>}
          </section>
        )}

        <section className="card">
          <h2>Historija</h2>
          <HistoryList lines={history} empty="Za ovu rezervaciju još nema zapisa." />
          {settlementHistory.length > 0 && <><h3 className="gap">Obračun</h3><HistoryList lines={settlementHistory} empty="" /></>}
        </section>
      </div>
    </div>
  )
}
