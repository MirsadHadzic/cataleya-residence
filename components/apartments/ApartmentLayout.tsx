// components/apartments/ApartmentLayout.tsx
// "Layout & beds": size, guests and a card per room with its beds.
import Image from 'next/image'
import { Bath, BedDouble, CookingPot, ExternalLink, Sofa, Trees, Users, type LucideIcon } from 'lucide-react'
import { type ApartmentLayout as Layout, type Room, bedText, roomSleeps } from '@/lib/apartmentLayouts'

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

export function ApartmentLayout({ layout, size, bedrooms, bathrooms, maxGuests }: Props) {
  const summary = [
    size ? `${size} m²` : null,
    `${bedrooms} ${bedrooms === 1 ? 'bedroom' : 'bedrooms'}`,
    `${bathrooms} ${bathrooms === 1 ? 'bathroom' : 'bathrooms'}`,
    `sleeps up to ${maxGuests}`,
    layout.floor ?? null,
  ].filter(Boolean)

  return (
    <section className="reveal" aria-labelledby="layout-heading">
      <h2 id="layout-heading" className="font-serif text-2xl text-charcoal mb-2">
        Layout &amp; Beds
      </h2>
      <p className="text-taupe text-sm font-sans font-light mb-6">{summary.join(' · ')}</p>

      <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {layout.rooms.map((room) => {
          const Icon = ROOM_ICONS[room.kind]
          const sleeps = roomSleeps(room)
          return (
            <li key={room.name} className="tile p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-3">
                  <span className="icon-badge" aria-hidden="true">
                    <Icon size={16} strokeWidth={1.5} />
                  </span>
                  <span className="font-sans text-sm text-charcoal">{room.name}</span>
                </span>
                {sleeps > 0 && (
                  <span className="flex items-center gap-1 text-xs font-sans text-taupe" title={`Sleeps ${sleeps}`}>
                    <Users size={12} strokeWidth={1.5} aria-hidden="true" />
                    {sleeps}
                  </span>
                )}
              </div>
              {room.beds && room.beds.length > 0 && (
                <p className="text-charcoal-muted text-sm font-sans font-light">
                  {room.beds.map(bedText).join(' + ')}
                </p>
              )}
              {room.note && <p className="text-taupe text-xs font-sans font-light leading-relaxed">{room.note}</p>}
            </li>
          )
        })}
      </ul>

      {layout.floorPlan && (
        <figure className="mt-6">
          <div className="relative aspect-[4/3] bg-white border border-champagne">
            <Image src={layout.floorPlan.src} alt={layout.floorPlan.alt} fill className="object-contain p-4" sizes="(max-width: 1024px) 100vw, 60vw" />
          </div>
          <figcaption className="text-taupe text-xs font-sans font-light mt-2">Floor plan, not to scale</figcaption>
        </figure>
      )}

      {layout.tourUrl && (
        <a href={layout.tourUrl} target="_blank" rel="noopener noreferrer" className="btn-outline inline-flex items-center gap-2 text-sm mt-6">
          Open the 360° tour
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      )}
    </section>
  )
}
