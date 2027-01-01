// lib/calendarSync.ts
// Reads the calendars of the connected platforms into our reservations, and saves the links.
// What an event means is decided in lib/calendarPlan.ts; this file loads and saves.
import { randomBytes } from 'node:crypto'
import type { Booking, ChannelFeed } from '@prisma/client'
import { checkCalendarUrl, fetchCalendar } from '@/lib/calendarFetch'
import { guestOf, planSync, referenceOf, type SyncAction } from '@/lib/calendarPlan'
import { getChannel, isChannelKey } from '@/lib/channels'
import { addDays, dayKey, stayTextWithYear, todayKey } from '@/lib/dates'
import { parseCalendar, type CalendarEvent } from '@/lib/ical'
import { prisma } from '@/lib/prisma'
import {
  RecordError, atNoon, clearEmptyMarks, describeStay, findTaken, getReportSettings, lockApartment, rangeOf, writeHistory,
  type Actor, type Tx,
} from '@/lib/record'

/** How old a calendar may get before a visit to the site refreshes it */
export const MAX_AGE_MINUTES = 10

export interface Conflict {
  apartmentName: string
  /** Two descriptions of stays that hold the same night */
  stays: [string, string]
}

export interface FeedResult {
  feedId: string
  ok: boolean
  /** Something changed, so public pages have to show new dates */
  changed: boolean
  conflicts: Conflict[]
  error?: string
}

type Fetcher = (url: string) => Promise<string>
type FeedWithName = ChannelFeed & { apartment: { name: string } }

export interface SyncOptions {
  /** Calendars read more recently than this are left alone */
  olderThanMinutes?: number
  now?: Date
  /** Only for tests */
  fetcher?: Fetcher
}

/** Reads every connected calendar that is old enough. Safe to call often and from many places. */
export async function syncCalendars(options: SyncOptions = {}): Promise<FeedResult[]> {
  const now = options.now ?? new Date()
  const limit = new Date(now.getTime() - (options.olderThanMinutes ?? MAX_AGE_MINUTES) * 60_000)
  const feeds = await prisma.channelFeed.findMany({
    where: { importUrl: { not: null }, OR: [{ lastTriedAt: null }, { lastTriedAt: { lt: limit } }] },
    include: { apartment: { select: { name: true } } },
    orderBy: { createdAt: 'asc' },
  })
  const claimed: FeedWithName[] = []
  for (const feed of feeds) {
    // Whoever writes the time first does the work; the others skip this calendar.
    const { count } = await prisma.channelFeed.updateMany({
      where: { id: feed.id, OR: [{ lastTriedAt: null }, { lastTriedAt: { lt: limit } }] },
      data: { lastTriedAt: now },
    })
    if (count === 1) claimed.push(feed)
  }
  // Downloads can be slow, so they run together; saving goes one by one.
  const downloads = await Promise.all(claimed.map((feed) =>
    (options.fetcher ?? fetchCalendar)(feed.importUrl!).then(parseCalendar).then(
      (events) => ({ events, error: null }),
      (error: unknown) => ({ events: null, error: error instanceof Error ? error.message : 'Kalendar se ne može pročitati.' })
    )
  ))
  const results: FeedResult[] = []
  for (const [index, feed] of claimed.entries()) {
    const { events, error } = downloads[index]
    results.push(events ? await saveFeed(feed, events, now) : await reportFailure(feed, error))
  }
  return results
}

/** An unreadable calendar changes nothing: the last known reservations stay as they are. */
async function reportFailure(feed: FeedWithName, message: string): Promise<FeedResult> {
  console.error(`[calendar] ${feed.channel}, ${feed.apartment.name}: ${message}`)
  await prisma.channelFeed.update({ where: { id: feed.id }, data: { lastError: message.slice(0, 300) } })
  return { feedId: feed.id, ok: false, changed: false, conflicts: [], error: message }
}

async function saveFeed(feed: FeedWithName, events: CalendarEvent[], now: Date): Promise<FeedResult> {
  try {
    return { feedId: feed.id, ok: true, ...await saveEvents(feed, events, now) }
  } catch (error) {
    console.error('[calendar] Saving failed:', error)
    return reportFailure(feed, 'Kalendar je pročitan, ali nije sačuvan. Pokušaće se ponovo.')
  }
}

const KEEP_DAYS = 60

async function saveEvents(feed: FeedWithName, events: CalendarEvent[], now: Date) {
  const today = todayKey(now)
  const { trackFrom } = await getReportSettings()
  // Both sides are cut at the same day, or an old event would be added again on every reading.
  const since = [trackFrom, addDays(today, -KEEP_DAYS)].sort().at(-1)!
  const { apartmentId } = feed

  return prisma.$transaction(async (tx) => {
    await lockApartment(tx, apartmentId)
    const own = (await tx.booking.findMany({ where: { feedId: feed.id, checkOut: { gt: atNoon(addDays(since, -1)) } } }))
      .filter((booking) => rangeOf(booking).to > since)
    const others = await tx.booking.findMany({
      where: {
        apartmentId, status: 'CONFIRMED', checkOut: { gt: atNoon(addDays(today, -1)) },
        // Written out, because in SQL "not this link" leaves out stays that have no link at all.
        OR: [{ feedId: null }, { feedId: { not: feed.id } }],
      },
    })
    const blocks = await tx.blockedDate.findMany({ where: { apartmentId, endDate: { gt: atNoon(addDays(today, -1)) } } })
    const sent = (savedAt: Date) => feed.lastPulledAt !== null && savedAt < feed.lastPulledAt

    const actions = planSync({
      channel: feed.channel, events, today, since, now,
      known: own.map((booking) => ({
        id: booking.id, uid: booking.externalUid, ...rangeOf(booking), status: booking.status,
        note: booking.syncState === 'SAME_DATES' || booking.syncState === 'CLOSED_BY_US' ? booking.syncState : null,
        missingSince: booking.missingSince,
      })),
      otherStays: [
        ...others.map((booking) => ({ ...rangeOf(booking), sent: sent(booking.updatedAt) })),
        ...blocks.map((block) => ({ from: dayKey(block.startDate), to: dayKey(block.endDate), sent: sent(block.createdAt) })),
      ],
    })

    const byId = new Map(own.map((booking) => [booking.id, booking]))
    const touched: Booking[] = []
    let changed = false
    for (const action of actions) {
      const saved = await saveAction(tx, feed, action, byId, now)
      if (saved === null) continue
      changed = true
      if (saved && saved.status === 'CONFIRMED') touched.push(saved)
    }

    const conflicts: Conflict[] = []
    for (const booking of touched) {
      await clearEmptyMarks(tx, apartmentId, rangeOf(booking))
      const { bookings } = await findTaken(tx, apartmentId, rangeOf(booking), booking.id)
      for (const other of bookings) {
        const stays: Conflict['stays'] = [describeStay(booking, feed.apartment.name), describeStay(other, feed.apartment.name)]
        conflicts.push({ apartmentName: feed.apartment.name, stays })
        await writeHistory(tx, 'SYNC', `PREKLAPANJE: ${stays.join(' i ')}`, { bookingId: booking.id, apartmentId })
      }
    }
    await tx.channelFeed.update({ where: { id: feed.id }, data: { lastOkAt: now, lastError: null, lastEvents: events.length } })
    return { changed, conflicts }
  })
}

/** Saves one decision. null: nothing that a visitor or a host would notice. */
async function saveAction(
  tx: Tx, feed: FeedWithName, action: SyncAction, byId: Map<string, Booking>, now: Date
): Promise<Booking | undefined | null> {
  const history = (text: string, booking: Booking) =>
    writeHistory(tx, 'SYNC', `${text}: ${describeStay(booking, feed.apartment.name)}`, { bookingId: booking.id, apartmentId: feed.apartmentId })

  if (action.type === 'CREATE') {
    const { event, note } = action
    const booking = await tx.booking.create({
      data: {
        apartmentId: feed.apartmentId, feedId: feed.id, channel: feed.channel, source: 'MANUAL',
        checkIn: atNoon(event.start), checkOut: atNoon(event.end),
        status: note ? 'CANCELLED' : 'CONFIRMED', syncState: note,
        externalUid: event.uid, externalRef: referenceOf(event), guestName: guestOf(event),
        // The first reading brings everything booked before, so the day of booking is not known.
        bookedAt: feed.lastOkAt ? now : null,
      },
    })
    await history(note === 'SAME_DATES' ? 'Isti datumi kao postojeća rezervacija, čeka odgovor domaćina'
      : note === 'CLOSED_BY_US' ? 'Platforma je zatvorila datume iz našeg kalendara' : 'Nova rezervacija', booking)
    return note === 'CLOSED_BY_US' ? null : booking
  }

  const before = byId.get(action.id)
  if (!before) return null
  const update = (data: Parameters<Tx['booking']['update']>[0]['data']) => tx.booking.update({ where: { id: before.id }, data })

  switch (action.type) {
    case 'SEEN':
      if (before.externalUid !== action.uid || before.missingSince) await update({ externalUid: action.uid, missingSince: null })
      return null
    case 'MISSING':
      await update({ missingSince: now })
      return null
    case 'MOVE': {
      const { event, note } = action
      const booking = await update({
        checkIn: atNoon(event.start), checkOut: atNoon(event.end), externalUid: event.uid, missingSince: null,
        status: note ? 'CANCELLED' : 'CONFIRMED', syncState: note,
      })
      const old = rangeOf(before)
      await history(`Platforma je promijenila datume (bilo je ${stayTextWithYear(old.from, old.to)})`, booking)
      return booking
    }
    case 'REVIVE': {
      const { event } = action
      const booking = await update({
        checkIn: atNoon(event.start), checkOut: atNoon(event.end), externalUid: event.uid, status: 'CONFIRMED', missingSince: null,
      })
      await history('Rezervacija je ponovo na platformi', booking)
      return booking
    }
    case 'CANCEL': {
      const booking = await update({ status: 'CANCELLED' })
      await history('Otkazano na platformi', booking)
      return booking
    }
    case 'FORGET':
      // Never was a reservation, only a note about dates the host closed on the platform.
      await tx.booking.delete({ where: { id: before.id } })
      return null
  }
}

// --- Links ---------------------------------------------------------------------

/** The link of our calendar that the platform reads. The long random part is the only key to it. */
export const exportPath = (feed: Pick<ChannelFeed, 'exportToken'>) => `/icalendar/${feed.exportToken}.ics`

/** Makes the connection of an apartment with a platform, so that our link exists to be copied. */
export async function openFeed(apartmentId: string, channel: string): Promise<ChannelFeed> {
  if (!isChannelKey(channel) || getChannel(channel).kind !== 'PLATFORM') throw new RecordError('Izaberite platformu.')
  return prisma.channelFeed.upsert({
    where: { apartmentId_channel: { apartmentId, channel } },
    create: { apartmentId, channel, exportToken: randomBytes(24).toString('base64url') },
    update: {},
  })
}

/** Saves the platform's link, after reading the calendar once to be sure that it works. */
export async function saveImportUrl(feedId: string, address: string | null, actor: Actor, fetcher: Fetcher = fetchCalendar): Promise<ChannelFeed> {
  const feed = await prisma.channelFeed.findUnique({ where: { id: feedId }, include: { apartment: { select: { name: true } } } })
  if (!feed) throw new RecordError('Veza s platformom nije pronađena.')
  const name = `${getChannel(feed.channel).label}, ${feed.apartment.name}`
  let importUrl: string | null = null
  if (address?.trim()) {
    try {
      importUrl = checkCalendarUrl(address).toString()
      if (new URL(importUrl).pathname.startsWith('/icalendar/')) throw new Error('Ovo je naš link. Ovdje ide link koji daje platforma.')
      parseCalendar(await fetcher(importUrl))
    } catch (error) {
      throw new RecordError(error instanceof Error ? error.message : 'Link ne radi.')
    }
    const used = await prisma.channelFeed.findFirst({ where: { importUrl, id: { not: feedId } }, include: { apartment: { select: { name: true } } } })
    if (used) throw new RecordError(`Ovaj link je već upisan za ${getChannel(used.channel).label}, ${used.apartment.name}.`)
  }
  return prisma.$transaction(async (tx) => {
    // A new address has to be read right away, and its first reading brings older reservations.
    const saved = await tx.channelFeed.update({
      where: { id: feedId },
      data: { importUrl, lastTriedAt: null, lastError: null, ...(importUrl !== feed.importUrl ? { lastOkAt: null } : {}) },
    })
    // The link itself is a key to the calendar, so it never goes into the history.
    await writeHistory(tx, actor, `${importUrl ? 'Povezana platforma' : 'Prekinuta veza s platformom'}: ${name}.`, { apartmentId: feed.apartmentId })
    return saved
  })
}
