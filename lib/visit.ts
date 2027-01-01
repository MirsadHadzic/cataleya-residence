// lib/visit.ts
// Where this visit of the site started: the website it came from, the first page and the
// campaign from the link. Kept only in memory while the site is open (no cookies, nothing is
// stored on the visitor's device) and sent only together with a booking request.

export interface Visit {
  referrer: string
  landingPath: string
  utmSource: string
  utmMedium: string
  utmCampaign: string
}

let visit: Visit | null = null

/** Browser only. The first call decides, so it runs as soon as the site opens. */
export function currentVisit(): Visit {
  if (visit) return visit
  const query = new URLSearchParams(window.location.search)
  // Links from Google Ads carry only a click number, without the name of the source.
  const fromGoogleAds = ['gclid', 'gbraid', 'wbraid'].some((name) => query.has(name))
  visit = {
    referrer: document.referrer,
    landingPath: window.location.pathname,
    utmSource: query.get('utm_source') ?? (fromGoogleAds ? 'google' : ''),
    utmMedium: query.get('utm_medium') ?? (fromGoogleAds ? 'cpc' : ''),
    utmCampaign: query.get('utm_campaign') ?? '',
  }
  return visit
}
