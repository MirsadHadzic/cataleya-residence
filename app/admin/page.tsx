// app/admin/page.tsx
// Home of the admin: what has to be filled in, today's guests, the daily record, and for the
// owner the numbers of the month: earnings, prices and where the guests come from.
export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { Lock, Plus } from 'lucide-react'
import { EmailHealth } from '@/components/admin/EmailHealth'
import { CalendarRefresh, MarkEmptyButton, PriceForm, QuestionButtons } from '@/components/admin/record/Buttons'
import { plural } from '@/components/admin/record/format'
import { Ledger, Legend, MonthSteps } from '@/components/admin/record/Ledger'
import { Numbers, Origins, homePeriod } from '@/components/admin/record/Overview'
import { findTasks, loadAdminData, type AdminData, type AdminStay } from '@/lib/adminData'
import { isOwner, verifyStaffSession } from '@/lib/auth'
import { MAX_AGE_MINUTES } from '@/lib/calendarSync'
import { getChannel } from '@/lib/channels'
import { countNights, dayGenitive, dayTitle, isMonthKey, monthOf, nightsOf, nightsText, shortDay, stayText } from '@/lib/dates'
import { prisma } from '@/lib/prisma'

export default async function AdminHomePage({ searchParams }: { searchParams: Promise<{ month?: string; view?: string }> }) {
  const [{ role }, { month: asked, view }, data, requests] = await Promise.all([
    verifyStaffSession(), searchParams, loadAdminData(), prisma.bookingInquiry.count({ where: { status: 'PENDING' } }),
  ])
  const owner = isOwner(role)
  const { overlaps, questions, gaps, withoutPrice, brokenFeeds } = findTasks(data)
  const month = isMonthKey(asked) ? asked : monthOf(data.today)
  const period = homePeriod(data, month, view === 'year')
  const name = (id: string) => data.apartments.find((a) => a.id === id)?.name ?? ''
  const label = (stay: { channel: string }) => getChannel(stay.channel).label
  const openNights = gaps.reduce((sum, gap) => sum + nightsOf(gap.from, gap.to), 0)
  const connected = data.feeds.filter((feed) => feed.importUrl)
  const stale = connected.some((feed) => !feed.lastTriedAt || Date.now() - feed.lastTriedAt.getTime() > MAX_AGE_MINUTES * 60_000)
  const busy = overlaps.length + questions.length + gaps.length + withoutPrice.length > 0

  return (
    <div className="adm">
      <CalendarRefresh stale={stale} />
      <div className="head">
        <div>
          <h1>{dayTitle(data.today)}</h1>
          <p className="mut">{busy ? 'Ima nekoliko stvari za popuniti.' : 'Sve je popunjeno.'}</p>
        </div>
        <Link className="btn gold tall" href="/admin/bookings/new"><Plus size={20} />Nova rezervacija</Link>
      </div>

      <div className="stack">
        {owner && <EmailHealth />}

        {overlaps.map(([a, b]) => (
          <section key={a.id + b.id} className="todo red">
            <h2>Preklapanje: {name(a.apartmentId)}</h2>
            <p>{label(a)} ({stayText(a.from, a.to)}) i {label(b)} ({stayText(b.from, b.to)}) drže iste noći. Jedan gost mora dobiti drugi apartman ili termin.</p>
            <div className="acts">
              {[a, b].map((stay) => <Link key={stay.id} className="btn" href={`/admin/bookings/${stay.id}`}>Otvori: {label(stay)}</Link>)}
            </div>
          </section>
        ))}

        {owner && requests > 0 && (
          <section className="todo">
            <div className="item first">
              <h2>{plural(requests, 'novi zahtjev', 'nova zahtjeva', 'novih zahtjeva')} sa sajta</h2>
              <Link className="btn main" href="/admin/inquiries">Pogledaj</Link>
            </div>
          </section>
        )}

        {questions.length > 0 && (
          <section className="todo">
            <h2>Jeste li vi zatvorili datume?</h2>
            <p>Na platformi su zatvoreni isti datumi koje već drži vaš gost.</p>
            {questions.map((question) => (
              <div key={question.id} className="item">
                <span><b>{label(question)}, {name(question.apartmentId)}</b><br />{stayText(question.from, question.to)}</span>
                <QuestionButtons id={question.id} />
              </div>
            ))}
          </section>
        )}

        {gaps.length > 0 && (
          <section className="todo">
            <h2>Popuni evidenciju: {countNights(openNights)}</h2>
            <p>Je li neko spavao ovih noći?</p>
            {gaps.map((gap) => (
              <div key={gap.apartmentId + gap.from} className="item">
                <span><b>{name(gap.apartmentId)}</b><br />{countNights(nightsOf(gap.from, gap.to))}, {nightsText(gap.from, gap.to)}</span>
                <span className="acts">
                  <MarkEmptyButton ranges={[gap]} label="Nije rezervisano" />
                  <Link className="btn main" href={`/admin/bookings/new?apartment=${gap.apartmentId}&from=${gap.from}&to=${gap.to}`}>Rezervisano</Link>
                </span>
              </div>
            ))}
            {gaps.length > 1 && (
              <div className="item">
                <span>Ako nije bilo gostiju ni u jednoj od ovih noći:</span>
                <MarkEmptyButton ranges={gaps} label="Ništa nije bilo rezervisano" />
              </div>
            )}
          </section>
        )}

        {withoutPrice.length > 0 && (
          <section className="todo">
            <h2>Upiši cijenu</h2>
            {withoutPrice.map((stay) => (
              <div key={stay.id} className="item">
                <span><b>{label(stay)}, {name(stay.apartmentId)}</b><br />{stayText(stay.from, stay.to)}</span>
                <PriceForm id={stay.id} label={`Ukupna cijena, ${label(stay)}, ${stayText(stay.from, stay.to)}`} />
              </div>
            ))}
          </section>
        )}

        {owner && brokenFeeds.length > 0 && (
          <section className="todo red">
            <h2>Kalendar se ne čita</h2>
            {brokenFeeds.map((feed) => <p key={feed.id}>{label(feed)}, {name(feed.apartmentId)}: {feed.lastError}</p>)}
            <div className="acts"><Link className="btn" href="/admin/channels">Otvori kanale</Link></div>
          </section>
        )}

        {owner && connected.length === 0 && (
          <section className="card question">
            <h2>Povežite Booking i Airbnb</h2>
            <p className="para">Rezervacije tada ulaze same, a zauzeti datumi se zatvaraju na svim platformama.</p>
            <Link className="btn main" href="/admin/channels">Poveži</Link>
          </section>
        )}

        <section className="today" aria-label="Danas">
          {data.apartments.map((apartment) => <TodayCard key={apartment.id} data={data} apartment={apartment} label={label} />)}
        </section>

        {owner && <Numbers data={data} month={month} period={period} />}

        <section className="card flush" id="evidencija">
          <div className="head tight">
            <h2>Evidencija po danima</h2>
            <MonthSteps month={month} href={(value) => `/admin?month=${value}`} />
          </div>
          <Ledger data={data} month={month} />
          <Legend><span><Lock />upisano automatski, zaključano</span></Legend>
        </section>

        {owner && <Origins data={data} period={period} />}
      </div>
    </div>
  )
}

function TodayCard({ data, apartment, label }: {
  data: AdminData; apartment: { id: string; name: string }; label: (stay: AdminStay) => string
}) {
  const { today } = data
  const stays = data.stays.filter((stay) => stay.apartmentId === apartment.id)
  const now = stays.find((stay) => stay.from <= today && today < stay.to)
  const leaves = stays.find((stay) => stay.to === today)
  const next = stays.find((stay) => stay.from > today)
  const closed = data.blocks.some((block) => block.apartmentId === apartment.id && block.from <= today && today < block.to)
  return (
    <div className="card">
      <h3>{apartment.name}</h3>
      <p>
        {!now && (closed ? <b>Zatvoreno</b> : <b>Slobodno večeras</b>)}
        {now && (now.from === today
          ? <><b>Danas dolazi</b> {now.guest || 'gost'} ({label(now)})</>
          : <><b>Zauzeto</b> do {dayGenitive(now.to)} ({label(now)})</>)}
      </p>
      <p className="mut small">
        {leaves && <>Danas odlazi {leaves.guest || `gost (${label(leaves)})`}. </>}
        {next ? <>Sljedeći dolazak {shortDay(next.from)}.</> : 'Nema najavljenih dolazaka.'}
      </p>
    </div>
  )
}
