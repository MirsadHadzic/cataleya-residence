// lib/channels.ts
// Two separate questions about every reservation, so that the answers never mix:
//   channel:  HOW it was booked    (Booking.com, our site, phone, WhatsApp...)
//   foundVia: WHERE the guest found us (Google, Instagram, a friend, Booking.com...)
// A guest who sees us on Booking.com and then calls is channel PHONE, foundVia BOOKING.

export type ChannelKind = 'PLATFORM' | 'DIRECT'

/** Groups of the report chart */
export type ChannelGroup = 'DIRECT' | 'BOOKING' | 'AIRBNB' | 'OTHER'

export interface Channel {
  key: string
  label: string
  /** PLATFORM: takes a commission. DIRECT: the guest booked with the hosts themselves. */
  kind: ChannelKind
  group: ChannelGroup
}

export const CHANNELS = [
  { key: 'BOOKING', label: 'Booking', kind: 'PLATFORM', group: 'BOOKING' },
  { key: 'AIRBNB', label: 'Airbnb', kind: 'PLATFORM', group: 'AIRBNB' },
  { key: 'AGODA', label: 'Agoda', kind: 'PLATFORM', group: 'OTHER' },
  { key: 'VRBO', label: 'Vrbo / FeWo-direkt', kind: 'PLATFORM', group: 'OTHER' },
  { key: 'EXPEDIA', label: 'Expedia', kind: 'PLATFORM', group: 'OTHER' },
  { key: 'TRIP', label: 'Trip.com', kind: 'PLATFORM', group: 'OTHER' },
  { key: 'HALALBOOKING', label: 'HalalBooking', kind: 'PLATFORM', group: 'OTHER' },
  { key: 'OTHER_PLATFORM', label: 'Druga platforma', kind: 'PLATFORM', group: 'OTHER' },
  { key: 'WEB', label: 'Naš sajt', kind: 'DIRECT', group: 'DIRECT' },
  { key: 'PHONE', label: 'Telefon', kind: 'DIRECT', group: 'DIRECT' },
  { key: 'WHATSAPP', label: 'WhatsApp / Viber', kind: 'DIRECT', group: 'DIRECT' },
  { key: 'INSTAGRAM', label: 'Instagram poruka', kind: 'DIRECT', group: 'DIRECT' },
  { key: 'FACEBOOK', label: 'Facebook poruka', kind: 'DIRECT', group: 'DIRECT' },
  { key: 'EMAIL', label: 'Email', kind: 'DIRECT', group: 'DIRECT' },
  { key: 'IN_PERSON', label: 'Došao lično', kind: 'DIRECT', group: 'DIRECT' },
  { key: 'OTHER_DIRECT', label: 'Ostalo direktno', kind: 'DIRECT', group: 'DIRECT' },
] as const satisfies readonly Channel[]

export type ChannelKey = (typeof CHANNELS)[number]['key']

const BY_KEY = new Map<string, Channel>(CHANNELS.map((c) => [c.key, c]))

export function isChannelKey(value: unknown): value is ChannelKey {
  return typeof value === 'string' && BY_KEY.has(value)
}

export function getChannel(key: string): Channel {
  return BY_KEY.get(key) ?? BY_KEY.get('OTHER_DIRECT')!
}

export const PLATFORM_CHANNELS: Channel[] = CHANNELS.filter((c) => c.kind === 'PLATFORM')

/** What a host can choose by hand; requests from the site get "Naš sajt" by themselves. */
export const DIRECT_CHOICES: Channel[] = CHANNELS.filter((c) => c.kind === 'DIRECT' && c.key !== 'WEB')

/** Where the guest found us. Asked only for direct bookings: "Kako ste čuli za nas?" */
export const FOUND_VIA = [
  { key: 'GOOGLE', label: 'Google' },
  { key: 'INSTAGRAM', label: 'Instagram' },
  { key: 'FACEBOOK', label: 'Facebook' },
  { key: 'BOOKING', label: 'Vidio nas na Bookingu' },
  { key: 'AIRBNB', label: 'Vidio nas na Airbnbu' },
  { key: 'REFERRAL', label: 'Preporuka' },
  { key: 'RETURNING', label: 'Već je bio kod nas' },
  { key: 'PASSING', label: 'Prolazio pored' },
  { key: 'UNKNOWN', label: 'Ne zna se' },
] as const

export type FoundKey = (typeof FOUND_VIA)[number]['key']

const FOUND_LABELS = new Map<string, string>(FOUND_VIA.map((f) => [f.key, f.label]))

export function isFoundKey(value: unknown): value is FoundKey {
  return typeof value === 'string' && FOUND_LABELS.has(value)
}

export function foundLabel(key: string | null): string {
  return FOUND_LABELS.get(key ?? '') ?? 'Nije upisano'
}

/** Where a visitor of the site came from, by the website name or the utm_source of the link. */
export function foundViaOfVisit(visit: { referrer: string | null; utmSource: string | null }): FoundKey | null {
  const from = `${visit.utmSource ?? ''} ${visit.referrer ?? ''}`.toLowerCase()
  if (/google|gclid|bing|yahoo|yandex|duckduckgo/.test(from)) return 'GOOGLE'
  if (/instagram|\big\b/.test(from)) return 'INSTAGRAM'
  if (/facebook|\bfb\b|messenger/.test(from)) return 'FACEBOOK'
  if (/booking\.com/.test(from)) return 'BOOKING'
  if (/airbnb/.test(from)) return 'AIRBNB'
  return null
}

/** Source of a booking; rows from before the channels existed have only `source`. */
export function channelOf(booking: { channel: string | null; source: string }): Channel {
  if (booking.channel) return getChannel(booking.channel)
  return getChannel(booking.source === 'WEBSITE' ? 'WEB' : 'OTHER_DIRECT')
}

/** Read from a platform's calendar or report: channel, apartment and dates are locked. */
export function isFromPlatform(booking: { externalUid: string | null; verifiedAt: Date | null }): boolean {
  return Boolean(booking.externalUid) || Boolean(booking.verifiedAt)
}

/** The channel was recorded by the system (platform or the form on the site): nobody can change it. */
export function channelIsLocked(booking: {
  source: string
  externalUid: string | null
  verifiedAt: Date | null
}): boolean {
  return booking.source === 'WEBSITE' || isFromPlatform(booking)
}

/** Colors checked for color-blind readers, in the order of GROUP_ORDER. */
export const GROUPS: Record<ChannelGroup, { label: string; color: string }> = {
  DIRECT: { label: 'Direktno', color: '#00a07f' },
  BOOKING: { label: 'Booking', color: '#257de0' },
  AIRBNB: { label: 'Airbnb', color: '#f47230' },
  OTHER: { label: 'Ostale platforme', color: '#6a4ce2' },
}

export const GROUP_ORDER: ChannelGroup[] = ['DIRECT', 'BOOKING', 'AIRBNB', 'OTHER']
