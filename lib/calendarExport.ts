// lib/calendarExport.ts
// Our calendar for one platform: every taken date of the apartment, without any guest data.
import { addDays, dayKey, todayKey } from '@/lib/dates'
import { buildCalendar } from '@/lib/ical'
import { prisma } from '@/lib/prisma'
import { atNoon, rangeOf } from '@/lib/record'

const HOST = 'cataleyresidence-sarajevo.com'

/** null: there is no such link. `readByPlatform`: false when a person opened it in a browser. */
export async function exportCalendar(token: string, readByPlatform: boolean, now = new Date()): Promise<string | null> {
  const feed = await prisma.channelFeed.findUnique({
    where: { exportToken: token }, include: { apartment: { select: { id: true, name: true } } },
  })
  if (!feed) return null
  const today = todayKey(now)
  const recent = atNoon(addDays(today, -1))
  const [bookings, blocks] = await Promise.all([
    prisma.booking.findMany({
      // The platform already knows its own reservations; sending them back would close them twice.
      where: { apartmentId: feed.apartment.id, status: 'CONFIRMED', checkOut: { gt: recent }, OR: [{ feedId: null }, { feedId: { not: feed.id } }] },
      select: { id: true, checkIn: true, checkOut: true }, orderBy: { checkIn: 'asc' },
    }),
    prisma.blockedDate.findMany({ where: { apartmentId: feed.apartment.id, endDate: { gt: recent } }, orderBy: { startDate: 'asc' } }),
  ])
  const events = [
    // Some platforms refuse an empty calendar, and Airbnb then keeps old dates closed for good.
    // A day in the past closes nothing.
    { uid: `start@${HOST}`, start: addDays(today, -3), end: addDays(today, -2), summary: 'Calendar' },
    ...bookings.map((booking) => {
      const { from, to } = rangeOf(booking)
      return { uid: `${booking.id}@${HOST}`, start: from, end: to, summary: 'Reserved' }
    }),
    ...blocks.map((block) => ({ uid: `${block.id}@${HOST}`, start: dayKey(block.startDate), end: dayKey(block.endDate), summary: 'Closed' })),
  ].filter((event) => event.start < event.end)

  // Taken before the answer leaves, so a stay saved in the meantime does not count as sent.
  if (readByPlatform) await prisma.channelFeed.update({ where: { id: feed.id }, data: { lastPulledAt: now } })
  return buildCalendar(`Cataleya Residence, ${feed.apartment.name}`, events, now)
}
