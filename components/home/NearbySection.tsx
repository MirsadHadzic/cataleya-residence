// components/home/NearbySection.tsx
// "Nearby": the hosts' picks for food, coffee and everyday needs, filterable by category.
'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowUpRight, Building2, Car, Coffee, Footprints, ShoppingBasket, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { NEARBY, type NearbyPlace } from '@/lib/locationGuide'

type Filter = 'all' | NearbyPlace['category']

const CATEGORY_ICONS: Record<NearbyPlace['category'], LucideIcon> = {
  food: UtensilsCrossed,
  sweets: Coffee,
  essentials: ShoppingBasket,
}

export function NearbySection() {
  const t = useTranslations('nearby')
  const [filter, setFilter] = useState<Filter>('all')
  const places = filter === 'all' ? NEARBY : NEARBY.filter((p) => p.category === filter)
  const filters: Filter[] = ['all', 'food', 'sweets', 'essentials']

  return (
    <section id="nearby" className="section-padding bg-ivory-warm">
      <div className="container-content">
        <div className="reveal flex flex-col gap-8 mb-12">
          <div className="max-w-2xl">
            <span className="label-text block mb-4">{t('label')}</span>
            <h2 className="heading-xl text-charcoal mb-5">{t('title')}</h2>
            <p className="text-taupe font-light leading-relaxed">{t('intro')}</p>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('label')}>
            {filters.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`px-4 py-2 text-xs font-sans tracking-widest uppercase border transition-colors duration-300 ${
                  filter === f
                    ? 'bg-charcoal text-white border-charcoal'
                    : 'bg-white/60 text-charcoal-muted border-champagne-dark hover:border-gold'
                }`}
              >
                {t(f)}
              </button>
            ))}
          </div>
        </div>

        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {places.map((place) => {
            const Icon = CATEGORY_ICONS[place.category]
            const ModeIcon = place.mode === 'walk' ? Footprints : place.mode === 'drive' ? Car : Building2
            const time =
              place.mode === 'here'
                ? t('inBuilding')
                : t(place.mode, { minutes: place.minutes })
            return (
              <li key={place.id} className="tile p-6 flex flex-col">
                <div className="flex items-start justify-between gap-3 mb-4">
                  <span className="icon-badge" aria-hidden="true">
                    <Icon size={16} strokeWidth={1.5} />
                  </span>
                  <span className="chip">
                    <ModeIcon size={13} strokeWidth={1.5} className="text-gold-deep" aria-hidden="true" />
                    {time}
                  </span>
                </div>
                <h3 className="font-serif text-xl text-charcoal">{place.name ?? t(`${place.id}Name`)}</h3>
                <p className="text-xs font-sans tracking-widest uppercase text-taupe mt-1 mb-3">
                  {t(place.category)} · {place.area}
                </p>
                <p className="text-charcoal-muted text-sm font-light leading-relaxed flex-1">{t(place.id)}</p>
                {place.maps && (
                  <a
                    href={place.maps}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex items-center gap-1.5 text-gold-deep text-xs font-sans tracking-widest uppercase hover:text-charcoal transition-colors"
                  >
                    {t('openInMaps')}
                    <ArrowUpRight size={13} aria-hidden="true" className="rtl:-scale-x-100" />
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
