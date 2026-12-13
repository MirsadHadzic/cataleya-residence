// lib/analytics.ts
// Visit statistics with Umami Cloud (https://umami.is): no cookies, so no consent
// banner is needed. Umami counts only visits on the live domain (data-domains), never
// Vercel previews or localhost.
//
// What the owners see in Umami: visits, where visitors come from (Google, Instagram,
// Booking...), and the events below: booking requests and taps on call, WhatsApp,
// Viber, e-mail and directions.

import { LINKS, SITE_URL } from '@/lib/site'

// Umami Cloud website "Cataleya Residence" (EU). The ID is public: it is in every page.
// NEXT_PUBLIC_UMAMI_WEBSITE_ID can point to another Umami website instead.
const CATALEYA_UMAMI_WEBSITE_ID = '2260d8fa-5da6-40b3-9361-1aa8d8082343'
export const UMAMI_WEBSITE_ID = (process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID || CATALEYA_UMAMI_WEBSITE_ID).trim()
export const UMAMI_SCRIPT_URL = 'https://cloud.umami.is/script.js'
export const UMAMI_DASHBOARD_URL = 'https://cloud.umami.is/analytics/eu/websites'

// Event names as they appear in the Umami dashboard (in Bosnian, for the owners).
// Umami allows up to 50 characters per name.
export const EVENTS = {
  inquiryStarted: 'Upit započet',
  inquirySent: 'Upit poslan',
  datesTaken: 'Termin zauzet',
  call: 'Poziv',
  whatsapp: 'WhatsApp',
  viber: 'Viber',
  email: 'E-mail',
  directionsToUs: 'Upute do apartmana',
  routeOnMap: 'Ruta na mapi',
  googleProfile: 'Google profil i recenzije',
  placeOnMap: 'Preporuka na mapi',
  instagram: 'Instagram',
} as const

export type EventData = Record<string, string | number>

declare global {
  interface Window {
    umami?: { track: (name: string, data?: EventData) => unknown }
  }
}

// Hostnames Umami may count: the live domain with and without "www".
export function trackedDomains(siteUrl: string = SITE_URL): string {
  const host = new URL(siteUrl).hostname
  const bare = host.replace(/^www\./, '')
  return Array.from(new Set([host, bare, `www.${bare}`])).join(',')
}

const OWN_PLACE_ID = (new URL(LINKS.googleMaps).searchParams.get('query_place_id') || '').toLowerCase()

/** Which event a tap on this link counts as, or null for links that are not tracked. */
export function eventForLink(href: string): string | null {
  const h = href.trim().toLowerCase()
  if (h.startsWith('tel:')) return EVENTS.call
  if (h.startsWith('viber:')) return EVENTS.viber
  if (h.startsWith('mailto:')) return EVENTS.email
  if (/^https?:\/\/(wa\.me|api\.whatsapp\.com|(www\.)?whatsapp\.com)\//.test(h)) return EVENTS.whatsapp
  if (/^https?:\/\/(www\.)?instagram\.com\//.test(h)) return EVENTS.instagram
  if (/^https?:\/\/(www\.)?google\.[a-z.]+\/maps\/dir\//.test(h)) {
    // Directions with a start point go from the apartment to a place in the guide.
    return h.includes('origin=') ? EVENTS.routeOnMap : EVENTS.directionsToUs
  }
  if (/^https?:\/\/(www\.)?google\.[a-z.]+\/maps\//.test(h)) {
    return OWN_PLACE_ID && h.includes(OWN_PLACE_ID) ? EVENTS.googleProfile : EVENTS.placeOnMap
  }
  return null
}

// Readable names for the page sections, shown as "mjesto" (where the tap happened).
const SECTION_NAMES: Record<string, string> = {
  apartments: 'apartmani',
  contact: 'kontakt',
  experience: 'iskustvo',
  faq: 'česta pitanja',
  location: 'kako doći',
  nearby: 'u blizini',
  reviews: 'recenzije',
  sarajevo: 'Sarajevo vodič',
}

/** Where on the page an element sits, for example "zaglavlje", "forma za upit" or "kako doći". */
export function areaOf(el: Element): string {
  const marked = el.closest('[data-track-area]')?.getAttribute('data-track-area')
  if (marked) return marked
  if (el.closest('header')) return 'zaglavlje'
  if (el.closest('footer')) return 'podnožje'
  const section = el.closest('section[id]')?.id
  if (section) return SECTION_NAMES[section] ?? section
  return 'stranica'
}

// Events from taps that happen before the tracker has loaded wait here.
// (window.umami itself must stay undefined until then: the tracker only sets it up
// when it is missing.)
const pending: Array<[string, EventData | undefined]> = []

export function trackEvent(name: string, data?: EventData): void {
  if (typeof window === 'undefined' || !UMAMI_WEBSITE_ID) return
  try {
    if (typeof window.umami?.track === 'function') window.umami.track(name, data)
    else if (pending.length < 20) pending.push([name, data])
  } catch {
    // Statistics must never break the page.
  }
}

export function flushPendingEvents(): void {
  if (typeof window === 'undefined' || typeof window.umami?.track !== 'function') return
  for (const [name, data] of pending.splice(0)) {
    try {
      window.umami.track(name, data)
    } catch {
      // ignore
    }
  }
}

// Owners and developers can switch off counting of their own visits on a device
// (Umami's own setting, kept in this browser's localStorage).
export const OWN_VISITS_KEY = 'umami.disabled'
