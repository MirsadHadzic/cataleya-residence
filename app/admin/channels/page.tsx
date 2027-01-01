// app/admin/channels/page.tsx
// Booking platforms: links between calendars, how fresh they are, and reports with prices.
export const dynamic = 'force-dynamic'
// Saving first looks at the calendars of the platforms, which can take a while.
export const maxDuration = 60

import { CalendarRefresh } from '@/components/admin/record/Buttons'
import { AddPlatform, FeedLinks, RefreshButton } from '@/components/admin/record/FeedCard'
import { ReportUpload } from '@/components/admin/record/ReportUpload'
import { loadAdminData } from '@/lib/adminData'
import { MAX_AGE_MINUTES, exportPath } from '@/lib/calendarSync'
import { GROUPS, PLATFORM_CHANNELS, getChannel } from '@/lib/channels'
import { timeAgo } from '@/lib/dates'
import { SITE_URL } from '@/lib/site'

export default async function ChannelsPage() {
  const data = await loadAdminData()
  const connected = data.feeds.filter((feed) => feed.importUrl)
  const stale = connected.some((feed) => !feed.lastTriedAt || Date.now() - feed.lastTriedAt.getTime() > MAX_AGE_MINUTES * 60_000)

  return (
    <div className="adm">
      <CalendarRefresh stale={stale} />
      <div className="head"><h1>Kanali</h1>{connected.length > 0 && <RefreshButton />}</div>
      <div className="stack">
        <section className="card">
          <h2>Povezane platforme</h2>
          <p className="mut para">Rezervacije s platformi ulaze same. Zauzeti datumi idu nazad na ostale platforme.</p>
          {data.apartments.map((apartment) => {
            const feeds = data.feeds.filter((feed) => feed.apartmentId === apartment.id)
            const others = PLATFORM_CHANNELS.filter((channel) => !feeds.some((feed) => feed.channel === channel.key))
            return (
              <div key={apartment.id}>
                <div className="head tight gap"><h3>{apartment.name}</h3><AddPlatform apartmentId={apartment.id} platforms={others.map(({ key, label }) => ({ key, label }))} /></div>
                {feeds.length === 0 && <p className="mut">Još nije povezano ni s jednom platformom.</p>}
                {feeds.map((feed) => {
                  const channel = getChannel(feed.channel)
                  return (
                    <details key={feed.id} className="feed" open={!feed.importUrl || Boolean(feed.lastError)}>
                      <summary>
                        <span className="tag"><i className="dot" style={{ background: GROUPS[channel.group].color }} />{channel.label}</span>
                        <span className="mut small">
                          {feed.importUrl ? (feed.lastOkAt ? `Rezervacije učitane ${timeAgo(feed.lastOkAt)}. ` : 'Rezervacije još nisu učitane. ') : 'Čeka njihov link. '}
                          {feed.lastPulledAt ? `Zauzeti datumi poslani ${timeAgo(feed.lastPulledAt)}.` : 'Platforma još nije uzela naš link.'}
                        </span>
                        {feed.lastError && <span className="red small">{feed.lastError}</span>}
                        <span className="btn small soft" />
                      </summary>
                      <FeedLinks feedId={feed.id} label={channel.label} ourLink={`${SITE_URL}${exportPath(feed)}`} connected={Boolean(feed.importUrl)} />
                    </details>
                  )
                })}
              </div>
            )
          })}
        </section>

        <div className="two">
          <section className="card">
            <h2>Izvještaj s platforme</h2>
            <p className="para">Kalendar donosi samo datume. Jednom mjesečno ubacite izvještaj, pa se cijene, provizija i država gosta popune same. Isti fajl možete ubaciti više puta.</p>
            <ReportUpload apartments={data.apartments.map(({ id, name }) => ({ id, name }))} />
          </section>
          <section className="card">
            <h2>Gdje su linkovi i izvještaji</h2>
            <h3 className="gap">Booking</h3>
            <p>Linkovi: Extranet, Cijene i raspoloživost, Sinhronizacija kalendara. Izvještaj: Extranet, Rezervacije, Preuzmi, ili Finansije, Izvodi rezervacija.</p>
            <p className="para">Ako Booking ne prihvati naš link, dodajte mu link koji daje Airbnb. Airbnb u svoj kalendar uključi i datume koje je dobio od nas.</p>
            <h3 className="gap">Airbnb</h3>
            <p>Linkovi: Kalendar, Dostupnost, Poveži kalendare. Izvještaj: Zarada, Preuzmi CSV.</p>
            <h3 className="gap">Koliko brzo</h3>
            <p className="para">Mi čitamo njihove kalendare čim neko otvori stranicu apartmana ili ovu administraciju, a najmanje jednom dnevno. Platforme naš kalendar čitaju svakih nekoliko sati, pa za isti dan uvijek pogledajte i njihovu aplikaciju.</p>
          </section>
        </div>
      </div>
    </div>
  )
}
