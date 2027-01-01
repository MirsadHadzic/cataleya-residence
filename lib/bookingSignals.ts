// lib/bookingSignals.ts
// Server-side helper: availability hints that are always true.
// "Limited" is based on the real number of free nights, never on how many
// bookings were created (false scarcity is an unfair commercial practice).

import { prisma } from '@/lib/prisma'

export interface BookingSignal {
  type: 'limited' | 'recent' | null
  freeNights: number
  windowDays: number
}

const WINDOW_DAYS = 30
const LIMITED_THRESHOLD = 7 // show the hint only when a week or less is still free

function dayKey(d: Date) {
  return d.toISOString().split('T')[0]
}

export async function getBookingSignal(apartmentId: string): Promise<BookingSignal> {
  const today = new Date()
  today.setHours(12, 0, 0, 0)
  const windowEnd = new Date(today)
  windowEnd.setDate(windowEnd.getDate() + WINDOW_DAYS)
  const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)

  const [bookings, blocks, recentConfirmed] = await Promise.all([
    prisma.booking.findMany({
      where: {
        apartmentId,
        status: 'CONFIRMED',
        checkIn: { lt: windowEnd },
        checkOut: { gt: today },
      },
      select: { checkIn: true, checkOut: true },
    }),
    prisma.blockedDate.findMany({
      where: {
        apartmentId,
        startDate: { lt: windowEnd },
        endDate: { gt: today },
      },
      select: { startDate: true, endDate: true },
    }),
    prisma.booking.count({
      where: {
        apartmentId,
        status: 'CONFIRMED',
        // Reservations imported from a platform's report are new in our database, not new bookings.
        OR: [
          { bookedAt: { gte: twoWeeksAgo } },
          { bookedAt: null, source: 'WEBSITE', createdAt: { gte: twoWeeksAgo } },
        ],
      },
    }),
  ])

  // Mark every night in the window that is taken by a stay or a block.
  const taken = new Set<string>()
  const ranges = [
    ...bookings.map((b) => ({ start: b.checkIn, end: b.checkOut })),
    ...blocks.map((b) => ({ start: b.startDate, end: b.endDate })),
  ]
  for (const { start, end } of ranges) {
    const cur = new Date(Math.max(start.getTime(), today.getTime()))
    cur.setHours(12, 0, 0, 0)
    while (cur < end && cur < windowEnd) {
      taken.add(dayKey(cur))
      cur.setDate(cur.getDate() + 1)
    }
  }

  const freeNights = Math.max(0, WINDOW_DAYS - taken.size)

  let type: BookingSignal['type'] = null
  if (freeNights > 0 && freeNights <= LIMITED_THRESHOLD) {
    type = 'limited'
  } else if (recentConfirmed > 0) {
    type = 'recent'
  }

  return { type, freeNights, windowDays: WINDOW_DAYS }
}
