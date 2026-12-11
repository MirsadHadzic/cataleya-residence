// components/admin/AnalyticsSettings.tsx
// Shows whether visit statistics (Umami) are on, and lets the owners stop counting
// their own visits on the device they are using.
'use client'

import { useEffect, useState } from 'react'
import { BarChart3, EyeOff, Eye } from 'lucide-react'
import { OWN_VISITS_KEY, UMAMI_WEBSITE_ID } from '@/lib/analytics'

export function AnalyticsSettings() {
  const enabled = Boolean(UMAMI_WEBSITE_ID)
  // null until the browser has been checked (localStorage exists only in the browser)
  const [excluded, setExcluded] = useState<boolean | null>(null)

  useEffect(() => {
    try {
      setExcluded(Boolean(localStorage.getItem(OWN_VISITS_KEY)))
    } catch {
      setExcluded(false)
    }
  }, [])

  const toggle = () => {
    try {
      if (excluded) localStorage.removeItem(OWN_VISITS_KEY)
      else localStorage.setItem(OWN_VISITS_KEY, '1')
      setExcluded(!excluded)
    } catch {
      // Private browsing can block localStorage; nothing else to do.
    }
  }

  return (
    <div className={`p-5 border space-y-4 ${enabled ? 'border-green-200 bg-green-50' : 'border-amber-300 bg-amber-50'}`}>
      <div>
        <p className="font-sans text-sm font-medium text-charcoal">
          {enabled ? 'Statistika posjeta je uključena (Umami)' : 'Statistika posjeta još nije uključena'}
        </p>
        <p className="font-sans text-sm text-gray-600 mt-1">
          {enabled
            ? 'Posjete, izvori posjeta (Google, Instagram, Booking…), pozivi, WhatsApp, Viber i poslani upiti vide se na Umamiju. Bez kolačića, pa nije potreban baner za pristanak.'
            : 'Otvorite besplatan račun na cloud.umami.is, dodajte stranicu i njen ID upišite na Vercelu kao NEXT_PUBLIC_UMAMI_WEBSITE_ID, pa ponovo objavite stranicu (Redeploy).'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={toggle}
          disabled={excluded === null}
          className="inline-flex items-center gap-2 px-4 py-2 bg-charcoal text-white text-xs font-sans tracking-widest uppercase hover:bg-charcoal-light disabled:opacity-60"
        >
          {excluded ? <Eye size={13} /> : <EyeOff size={13} />}
          {excluded ? 'Ponovo broji ovaj uređaj' : 'Ne broji moje posjete na ovom uređaju'}
        </button>
        {enabled && (
          <a
            href="https://cloud.umami.is"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 border border-charcoal text-charcoal text-xs font-sans tracking-widest uppercase hover:bg-white"
          >
            <BarChart3 size={13} />
            Otvori statistiku
          </a>
        )}
      </div>

      {excluded !== null && (
        <p className="font-sans text-xs text-gray-600" role="status">
          {excluded
            ? 'Posjete s ovog preglednika se ne broje. Uradite isto na svakom telefonu i računaru s kojeg otvarate stranicu.'
            : 'Posjete s ovog preglednika se trenutno broje kao i sve ostale.'}
        </p>
      )}
    </div>
  )
}
