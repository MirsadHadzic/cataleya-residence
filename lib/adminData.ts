// lib/adminData.ts
// Loads everything the admin pages show, in the shapes that lib/ledger.ts, lib/report.ts,
// lib/outlook.ts and lib/advice.ts work with. A few thousand short rows at most, so pages
// load all of it once and count in memory.
import type { ChannelFeed, ReportSettings } from '@prisma/client'
import { channelIsLocked, channelOf, isFromPlatform } from '@/lib/channels'
import { dayKey, todayKey } from '@/lib/dates'
import { findGaps, findOverlaps, type Range } from '@/lib/ledger'
import { prisma } from '@/lib/prisma'
import { getReportSettings, rangeOf } from '@/lib/record'
import type { CancelledStay, ReportRates, ReportStay } from '@/lib/report'

export interface AdminStay extends ReportStay {
  guest: string | null
  phone: string | null
  notes: string | null
  /** Reservation number on the platform */
  reference: string | null
  /** The channel cannot be changed */
  locked: boolean
  /** Apartment and dates cannot be changed either */
  fromPlatform: boolean
  /** The price comes from the platform's own report */
  verified: boolean
  /** The platform no longer shows a stay that has started: the host can cancel it */
  vanished: boolean
}

export interface AdminBlock extends Range {
  id: string
  apartmentId: string
  reason: string | null
}

/** A platform closed the dates of a stay it did not know about: who closed them? */
export interface OpenQuestion extends Range {
  id: string
  apartmentId: string
  channel: string
}

export interface AdminData {
  today: string
  settings: Pick<ReportSettings, 'trackFrom' | 'reminderOn' | 'reminderSentOn'>
  /** Zero unless the page is the settlement, see `loadAdminData` */
  rates: ReportRates
  apartments: { id: string; name: string; pricePerNight: number }[]
  stays: AdminStay[]
  cancelled: CancelledStay[]
  blocks: AdminBlock[]
  /** Nights marked as "not reserved", by apartment */
  emptyNights: Map<string, Set<string>>
  questions: OpenQuestion[]
  feeds: ChannelFeed[]
}

const NO_RATES: ReportRates = { booking: 0, airbnb: 0, other: 0, partner: 0 }

/**
 * Commissions and the agreed percentage are left out, so that no page can show them by mistake.
 * Only what the partner's login opens asks for them, with `settlement`.
 */
export async function loadAdminData(now = new Date(), { settlement = false } = {}): Promise<AdminData> {
  const [settings, apartments, bookings, blocked, checks, feeds] = await Promise.all([
    getReportSettings(),
    prisma.apartment.findMany({ where: { active: true }, select: { id: true, name: true, pricePerNight: true }, orderBy: { name: 'asc' } }),
    prisma.booking.findMany({ where: { status: { in: ['CONFIRMED', 'CANCELLED'] } }, orderBy: { checkIn: 'asc' } }),
    prisma.blockedDate.findMany({ orderBy: { startDate: 'asc' } }),
    prisma.dayCheck.findMany({ select: { apartmentId: true, night: true } }),
    prisma.channelFeed.findMany({ orderBy: { createdAt: 'asc' } }),
  ])
  const emptyNights = new Map<string, Set<string>>(apartments.map((a) => [a.id, new Set()]))
  for (const { apartmentId, night } of checks) emptyNights.get(apartmentId)?.add(night)

  return {
    today: todayKey(now),
    settings: { trackFrom: settings.trackFrom, reminderOn: settings.reminderOn, reminderSentOn: settings.reminderSentOn },
    rates: settlement ? { booking: settings.bookingRate, airbnb: settings.airbnbRate, other: settings.otherRate, partner: settings.partnerRate } : NO_RATES,
    apartments,
    stays: bookings.filter((b) => b.status === 'CONFIRMED').map((b) => ({
      id: b.id, apartmentId: b.apartmentId, ...rangeOf(b), channel: channelOf(b).key, foundVia: b.foundVia,
      bookedOn: b.bookedAt ? todayKey(b.bookedAt) : null, total: b.totalPrice, commission: settlement ? b.commissionAmount : null,
      country: b.guestCountry, partnerShare: settlement ? b.partnerShare : null, guest: b.guestName, phone: b.guestPhone, notes: b.notes,
      reference: b.externalRef, locked: channelIsLocked(b), fromPlatform: isFromPlatform(b),
      verified: b.verifiedAt !== null, vanished: b.missingSince !== null,
    })),
    // Cancelled rows with a note are closed dates and wrong entries: no guest has cancelled them.
    cancelled: bookings.filter((b) => b.status === 'CANCELLED' && !b.syncState)
      .map((b) => ({ apartmentId: b.apartmentId, channel: channelOf(b).key, ...rangeOf(b) })),
    blocks: blocked.map((b) => ({ id: b.id, apartmentId: b.apartmentId, from: dayKey(b.startDate), to: dayKey(b.endDate), reason: b.reason })),
    emptyNights,
    questions: bookings.filter((b) => b.syncState === 'SAME_DATES')
      .map((b) => ({ id: b.id, apartmentId: b.apartmentId, channel: channelOf(b).key, ...rangeOf(b) })),
    feeds,
  }
}

/** Everything a host still has to do, in the order of urgency. */
export function findTasks(data: AdminData) {
  const { today, settings } = data
  return {
    overlaps: findOverlaps(data.stays.filter((stay) => stay.to > today)),
    questions: data.questions,
    gaps: data.apartments.flatMap((apartment) =>
      findGaps({
        today, trackFrom: settings.trackFrom,
        stays: data.stays.filter((s) => s.apartmentId === apartment.id),
        blocks: data.blocks.filter((b) => b.apartmentId === apartment.id),
        emptyNights: data.emptyNights.get(apartment.id) ?? new Set(),
      }).map((gap) => ({ ...gap, apartmentId: apartment.id }))),
    /** Asked for once the guest has arrived; before that a platform's report may bring the price. */
    withoutPrice: data.stays.filter((s) => s.total === null && s.from < today && s.to > settings.trackFrom),
    brokenFeeds: data.feeds.filter((feed) => feed.importUrl && feed.lastError),
  }
}
