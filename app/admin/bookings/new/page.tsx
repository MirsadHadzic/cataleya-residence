// app/admin/bookings/new/page.tsx
// Entry of a reservation. Links from the daily record fill in the apartment and the dates.
export const dynamic = 'force-dynamic'
// Saving first looks at the calendars of the platforms, which can take a while.
export const maxDuration = 60

import { Wizard } from '@/components/admin/record/Wizard'
import { loadAdminData } from '@/lib/adminData'
import { dayKey, isDayKey } from '@/lib/dates'
import { prisma } from '@/lib/prisma'

export default async function NewBookingPage({ searchParams }: {
  searchParams: Promise<{ apartment?: string; from?: string; to?: string }>
}) {
  const [{ apartment, from, to }, data, seasons] = await Promise.all([searchParams, loadAdminData(), prisma.seasonPrice.findMany()])
  const known = data.apartments.some((a) => a.id === apartment)
  const start = {
    apartment: known ? apartment! : '',
    from: known && isDayKey(from) ? from : '',
    to: known && isDayKey(from) && isDayKey(to) && to > from ? to : '',
  }
  return (
    <div className="adm">
      <Wizard
        // A new link starts from the beginning instead of continuing the last entry.
        key={`${start.apartment} ${start.from} ${start.to}`}
        today={data.today}
        start={start}
        apartments={data.apartments.map((a) => ({
          id: a.id, name: a.name, price: a.pricePerNight,
          seasons: seasons.filter((s) => s.apartmentId === a.id).map((s) => ({ from: dayKey(s.startDate), to: dayKey(s.endDate), price: s.pricePerNight })),
          taken: [...data.stays, ...data.blocks].filter((x) => x.apartmentId === a.id).map(({ from: start, to: end }) => ({ from: start, to: end })),
          connected: data.feeds.filter((f) => f.apartmentId === a.id && f.importUrl).map((f) => f.channel),
        }))}
      />
    </div>
  )
}
