// app/admin/nights/page.tsx
// One question about passed nights: was anybody there?
export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { MarkEmptyButton, UnmarkButton } from '@/components/admin/record/Buttons'
import { loadAdminData } from '@/lib/adminData'
import { countNights, eachNight, isDayKey, monthOf, nightsOf, nightsText } from '@/lib/dates'

export default async function NightsPage({ searchParams }: {
  searchParams: Promise<{ apartment?: string; from?: string; to?: string }>
}) {
  const { apartment: id, from, to } = await searchParams
  const data = await loadAdminData()
  const apartment = data.apartments.find((a) => a.id === id)
  if (!apartment || !isDayKey(from) || !isDayKey(to) || to <= from || nightsOf(from, to) > 366) redirect('/admin')

  const home = `/admin?month=${monthOf(from)}#evidencija`
  const nights = eachNight(from, to)
  const marked = nights.filter((night) => data.emptyNights.get(apartment.id)?.has(night))
  const isMarked = marked.length === nights.length

  return (
    <div className="adm">
      <div className="wiz page">
        <header>
          <Link className="x" href={home} aria-label="Nazad"><ChevronLeft size={20} /></Link>
          <span className="mut">{apartment.name}</span>
          <span className="x ghost" />
        </header>
        <h2>{isMarked ? 'Nije bilo rezervisano' : 'Je li neko spavao?'}</h2>
        <p className="mut hint">{countNights(nights.length)}, {nightsText(from, to)}</p>
        <div className="big">
          {isMarked
            ? <UnmarkButton apartmentId={apartment.id} nights={marked} goTo={home} />
            : <MarkEmptyButton ranges={[{ apartmentId: apartment.id, from, to }]} label="Nije rezervisano" className="btn tall" goTo={home} />}
          <Link className="btn main tall" href={`/admin/bookings/new?apartment=${apartment.id}&from=${from}&to=${to}`}>
            {isMarked ? 'Ipak je bilo rezervisano' : 'Rezervisano'}
          </Link>
        </div>
      </div>
    </div>
  )
}
