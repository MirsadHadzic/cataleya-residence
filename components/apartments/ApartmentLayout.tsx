// components/apartments/ApartmentLayout.tsx
// "Layout & beds": size, guests and a card per room with its beds.
import Image from 'next/image'
import { getTranslations } from 'next-intl/server'
import { Bath, BedDouble, CookingPot, ExternalLink, Sofa, Trees, Users, type LucideIcon } from 'lucide-react'
import { type ApartmentLayout as Layout, type Room, roomSleeps } from '@/lib/apartmentLayouts'

const ROOM_ICONS: Record<Room['kind'], LucideIcon> = {
  bedroom: BedDouble,
  living: Sofa,
  kitchen: CookingPot,
  bathroom: Bath,
  outdoor: Trees,
}

interface Props {
  layout: Layout
  size: number | null
  bedrooms: number
  bathrooms: number
  maxGuests: number
}

export async function ApartmentLayout({ layout, size, bedrooms, bathrooms, maxGuests }: Props) {
  const t = await getTranslations('layout')
  const summary = [
    size ? t('size', { size }) : null,
    t('bedrooms', { count: bedrooms }),
    t('bathrooms', { count: bathrooms }),
    t('sleeps', { count: maxGuests }),
    layout.floor ? t(`floor_${layout.floor}`) : null,
  ].filter(Boolean)

  return (
    <section className="reveal" aria-labelledby="layout-heading">
      <h2 id="layout-heading" className="font-serif text-2xl text-charcoal mb-2">
        {t('title')}
      </h2>
      <p className="text-taupe text-sm font-sans font-light mb-6">{summary.join(' · ')}</p>

      <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {layout.rooms.map((room) => {
          const Icon = ROOM_ICONS[room.kind]
          const sleeps = roomSleeps(room)
          return (
            <li key={`${room.name}${room.n ?? ''}`} className="tile p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-3">
                  <span className="icon-badge" aria-hidden="true">
                    <Icon size={16} strokeWidth={1.5} />
                  </span>
                  <span className="font-sans text-sm text-charcoal">
                    {room.n ? t('room_bedroomN', { n: room.n }) : t(`room_${room.name}`)}
                  </span>
                </span>
                {sleeps > 0 && (
                  <span className="flex items-center gap-1 text-xs font-sans text-taupe" title={t('sleepsShort', { count: sleeps })}>
                    <Users size={12} strokeWidth={1.5} aria-hidden="true" />
                    {sleeps}
                  </span>
                )}
              </div>
              {room.beds && room.beds.length > 0 && (
                <p className="text-charcoal-muted text-sm font-sans font-light">
                  {room.beds.map((bed) => t(`bed_${bed.kind}`, { count: bed.count })).join(' + ')}
                </p>
              )}
              {room.note && <p className="text-taupe text-xs font-sans font-light leading-relaxed">{t(`note_${room.note}`)}</p>}
            </li>
          )
        })}
      </ul>

      {layout.floorPlan && (
        <figure className="mt-6">
          <div className="relative aspect-[4/3] bg-white border border-champagne">
            <Image src={layout.floorPlan.src} alt={layout.floorPlan.alt} fill className="object-contain p-4" sizes="(max-width: 1024px) 100vw, 60vw" />
          </div>
          <figcaption className="text-taupe text-xs font-sans font-light mt-2">{t('floorPlan')}</figcaption>
        </figure>
      )}

      {layout.tourUrl && (
        <a href={layout.tourUrl} target="_blank" rel="noopener noreferrer" className="btn-outline inline-flex items-center gap-2 text-sm mt-6">
          {t('tour')}
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      )}
    </section>
  )
}
