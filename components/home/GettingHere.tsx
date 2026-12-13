// components/home/GettingHere.tsx
// "Getting here": address, a list of places with travel times and a map that draws the way.
// Leaflet is loaded only when the map scrolls into view, so it costs nothing on first load.
'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import type { Map as LeafletMap, LayerGroup } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Car, Footprints, MapPin, Navigation } from 'lucide-react'
import { ADDRESS } from '@/lib/site'
import {
  APARTMENT_POSITION,
  DESTINATIONS,
  DIRECTIONS_TO_US,
  directionsUrl,
  type Destination,
} from '@/lib/locationGuide'

type Leaflet = typeof import('leaflet')

export function GettingHere() {
  const t = useTranslations('location')
  const [selectedId, setSelectedId] = useState<Destination['id']>('airport')
  const [ready, setReady] = useState(false)
  const mapEl = useRef<HTMLDivElement>(null)
  const leaflet = useRef<Leaflet | null>(null)
  const map = useRef<LeafletMap | null>(null)
  const layer = useRef<LayerGroup | null>(null)

  const selected = DESTINATIONS.find((d) => d.id === selectedId) ?? DESTINATIONS[0]
  const time = (d: Destination) =>
    d.mode === 'walk'
      ? t('walk', { minutes: d.minutes[0] })
      : t('drive', { range: d.minutes[0] === d.minutes[1] ? `${d.minutes[0]}` : `${d.minutes[0]}–${d.minutes[1]}` })

  // Create the map once, when it comes near the screen.
  useEffect(() => {
    const el = mapEl.current
    if (!el) return
    let cancelled = false
    const observer = new IntersectionObserver(
      async (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        observer.disconnect()
        const L = (await import('leaflet')).default
        if (cancelled) return
        const m = L.map(el, { scrollWheelZoom: false, attributionControl: true })
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(m)
        leaflet.current = L
        map.current = m
        layer.current = L.layerGroup().addTo(m)
        setReady(true)
      },
      { rootMargin: '300px' }
    )
    observer.observe(el)
    return () => {
      cancelled = true
      observer.disconnect()
      map.current?.remove()
      map.current = null
    }
  }, [])

  // Draw the apartments, every place, and the way to the selected one.
  useEffect(() => {
    const L = leaflet.current
    const m = map.current
    const group = layer.current
    if (!ready || !L || !m || !group) return
    group.clearLayers()

    const pin = (kind: 'home' | 'place' | 'active') => {
      const size = kind === 'home' ? 24 : kind === 'active' ? 20 : 16
      return L.divIcon({
        className: '',
        html: `<span class="map-pin map-pin--${kind}"></span>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      })
    }

    for (const d of DESTINATIONS) {
      const marker = L.marker(d.position, { icon: pin(d.id === selected.id ? 'active' : 'place'), keyboard: false })
        .on('click', () => setSelectedId(d.id))
        .addTo(group)
      if (d.id === selected.id) marker.bindTooltip(t(d.id), { permanent: true, direction: 'top', offset: [0, -10] })
    }
    L.marker(APARTMENT_POSITION, { icon: pin('home'), keyboard: false })
      .bindTooltip(t('here'), { permanent: true, direction: 'top', offset: [0, -10], className: 'map-tooltip--home' })
      .addTo(group)

    const line = L.polyline(selected.route, {
      color: '#86650D',
      weight: 4,
      opacity: 0.9,
      dashArray: selected.mode === 'walk' ? '2 8' : undefined,
      lineCap: 'round',
    }).addTo(group)
    m.fitBounds(line.getBounds().extend(selected.position), { padding: [40, 40], maxZoom: 16 })
  }, [ready, selected, t])

  return (
    <section id="location" className="section-padding bg-ivory">
      <div className="container-content">
        <div className="reveal max-w-2xl mb-12 md:mb-16">
          <span className="label-text block mb-4">{t('label')}</span>
          <h2 className="heading-xl text-charcoal mb-5">{t('title')}</h2>
          <p className="text-taupe font-light leading-relaxed">{t('intro')}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 lg:gap-8">
          {/* Address and places */}
          <div className="lg:col-span-2 bg-ivory-warm border border-champagne p-6 md:p-8 flex flex-col">
            <p className="label-text mb-3">{t('addressLabel')}</p>
            <p className="font-serif text-2xl text-charcoal">
              {ADDRESS.street}, {ADDRESS.postalCode} {ADDRESS.locality}
            </p>
            <p className="text-taupe text-sm font-light mt-1 mb-3">{ADDRESS.city}</p>
            <p className="text-charcoal-muted text-sm font-light leading-relaxed">{t('inBuilding')}</p>
            <a
              href={DIRECTIONS_TO_US}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 text-gold-deep text-xs font-sans tracking-widest uppercase hover:text-charcoal transition-colors"
            >
              <MapPin size={14} aria-hidden="true" />
              {t('directions')}
            </a>

            <p className="label-text mt-8 mb-3">{t('fromHere')}</p>
            <ul className="space-y-2" role="list">
              {DESTINATIONS.map((d) => {
                const active = d.id === selected.id
                const Icon = d.mode === 'walk' ? Footprints : Car
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(d.id)}
                      aria-pressed={active}
                      className={`w-full flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4 px-4 py-3 text-start border transition-colors duration-300 ${
                        active ? 'bg-white border-gold shadow-luxury' : 'bg-white/70 border-champagne hover:border-gold/60'
                      }`}
                    >
                      <span>
                        <span className="block font-sans text-sm text-charcoal">{t(d.id)}</span>
                        <span className="block text-xs text-taupe font-light mt-0.5">{t(`${d.id}Note`)}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-xs text-charcoal-muted whitespace-nowrap">
                        <Icon size={13} strokeWidth={1.5} className="text-gold-deep" aria-hidden="true" />
                        {time(d)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <a
              href={directionsUrl(selected.position, selected.mode)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary text-sm mt-6 justify-center"
            >
              <Navigation size={14} aria-hidden="true" />
              {t('navigate', { place: t(selected.id) })}
            </a>
          </div>

          {/* Map */}
          <div className="lg:col-span-3 relative min-h-[380px] lg:min-h-[560px] border border-champagne bg-champagne-light">
            <div
              ref={mapEl}
              dir="ltr"
              className="absolute inset-0 z-0"
              role="region"
              aria-label={t('mapLabel')}
            />
            {!ready && (
              <span className="absolute inset-0 flex items-center justify-center text-taupe text-sm font-sans">
                {t('loadingMap')}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
