// components/apartments/ApartmentFacts.tsx
// Icon chips with the key numbers of an apartment: size, guests, bedrooms, beds.
import { getTranslations } from 'next-intl/server'
import { BedDouble, DoorClosed, Maximize2, Users } from 'lucide-react'
import { countBeds, getLayout } from '@/lib/apartmentLayouts'

interface Props {
  slug: string
  size: number | null
  maxGuests: number
  bedrooms: number
  className?: string
}

export async function ApartmentFacts({ slug, size, maxGuests, bedrooms, className = '' }: Props) {
  const t = await getTranslations('facts')
  const beds = countBeds(getLayout(slug))
  const facts = [
    size ? { icon: Maximize2, text: t('size', { size }) } : null,
    { icon: Users, text: t('sleeps', { count: maxGuests }) },
    { icon: DoorClosed, text: t('bedrooms', { count: bedrooms }) },
    beds ? { icon: BedDouble, text: t('beds', { count: beds }) } : null,
  ].filter((f): f is { icon: typeof Users; text: string } => f !== null)

  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {facts.map(({ icon: Icon, text }) => (
        <li key={text} className="chip">
          <Icon size={13} strokeWidth={1.5} className="text-gold-deep" aria-hidden="true" />
          {text}
        </li>
      ))}
    </ul>
  )
}
