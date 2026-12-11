// components/analytics/Analytics.tsx
// Loads the Umami tracker (no cookies) and counts taps on call, WhatsApp, Viber,
// e-mail, map and Instagram links anywhere on the public site. Renders nothing
// until NEXT_PUBLIC_UMAMI_WEBSITE_ID is set.
'use client'

import Script from 'next/script'
import { useEffect } from 'react'
import {
  UMAMI_SCRIPT_URL,
  UMAMI_WEBSITE_ID,
  areaOf,
  eventForLink,
  flushPendingEvents,
  trackEvent,
  trackedDomains,
} from '@/lib/analytics'

export function Analytics() {
  useEffect(() => {
    if (!UMAMI_WEBSITE_ID) return

    // One listener for the whole page, so links added later are counted too.
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a[href]')
      if (!link) return
      const event = eventForLink(link.getAttribute('href') || '')
      if (event) trackEvent(event, { mjesto: areaOf(link) })
    }

    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  if (!UMAMI_WEBSITE_ID) return null

  return (
    <Script
      id="umami-tracker"
      src={UMAMI_SCRIPT_URL}
      strategy="afterInteractive"
      data-website-id={UMAMI_WEBSITE_ID}
      data-domains={trackedDomains()}
      onReady={flushPendingEvents}
    />
  )
}
