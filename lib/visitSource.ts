// lib/visitSource.ts
// Where a request from the site came from, in the fields of a reservation.
import type { BookingInquiry } from '@prisma/client'
import { foundViaOfVisit } from '@/lib/channels'
import { countryOfPhone } from '@/lib/countries'

/** Fields for the reservation that a host confirms from a request on the site. */
export function sourceOfRequest(
  inquiry: Pick<BookingInquiry, 'referrer' | 'utmSource' | 'utmMedium' | 'utmCampaign' | 'phone' | 'createdAt'>
) {
  const campaign = [inquiry.utmSource, inquiry.utmMedium, inquiry.utmCampaign].filter(Boolean).join(' / ')
  return {
    channel: 'WEB',
    foundVia: foundViaOfVisit(inquiry),
    marketing: campaign || inquiry.referrer,
    guestCountry: countryOfPhone(inquiry.phone),
    bookedAt: inquiry.createdAt,
    priceCurrency: 'EUR',
  }
}

const clean = (value: unknown, limit: number) =>
  typeof value === 'string' ? value.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, limit) || null : null

/**
 * Reads the hidden fields of the request form. Only the name of the referring website is kept,
 * never its full address, and a click inside our own site is not a source.
 */
export function readVisitFields(form: FormData, ownHost: string) {
  const referrer = clean(form.get('referrer'), 300)
  let host: string | null = null
  try {
    host = referrer ? new URL(referrer).hostname.replace(/^www\./, '') : null
  } catch {
    host = null
  }
  const path = clean(form.get('landingPath'), 200)
  return {
    referrer: host && host !== ownHost.replace(/^www\./, '') ? host : null,
    landingPath: path?.startsWith('/') ? path.split(/[?#]/)[0] : null,
    utmSource: clean(form.get('utmSource'), 80),
    utmMedium: clean(form.get('utmMedium'), 80),
    utmCampaign: clean(form.get('utmCampaign'), 120),
  }
}
