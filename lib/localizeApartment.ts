// lib/localizeApartment.ts
// Puts an apartment's texts into the visitor's language.
// English comes from the database. Another language is used field by field, and only while
// the English text in the database still matches the text that was translated, so an edit in
// the admin shows up at once (in English) instead of being hidden by an old translation.
import content from '@/prisma/apartment-content.json'
import { APARTMENT_TRANSLATIONS } from '@/content/apartmentTranslations'
import { amenityIcon } from '@/components/apartments/amenityIcon'
import type { LucideIcon } from 'lucide-react'

interface ApartmentTexts {
  slug: string
  tagline: string | null
  description: string
  longDescription: string | null
  amenities: string[]
}

export interface LocalizedTexts {
  tagline: string | null
  description: string
  longDescription: string | null
  amenities: { label: string; icon: LucideIcon }[]
}

const SOURCE = new Map(content.apartments.map((a) => [a.slug, a]))
const same = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? '').replace(/\s+/g, ' ').trim() === (b ?? '').replace(/\s+/g, ' ').trim()

export function localizeApartment(apartment: ApartmentTexts, locale: string): LocalizedTexts {
  const source = SOURCE.get(apartment.slug)
  const translation = locale === 'en' ? undefined : APARTMENT_TRANSLATIONS[locale]?.[apartment.slug]

  const pick = <K extends 'tagline' | 'description' | 'longDescription'>(key: K) =>
    translation && source && same(apartment[key], source[key]) ? translation[key] : apartment[key]

  const amenitiesMatch =
    !!translation &&
    !!source &&
    source.amenities.length === apartment.amenities.length &&
    source.amenities.every((a, i) => same(a, apartment.amenities[i]))

  return {
    tagline: pick('tagline'),
    description: pick('description') ?? apartment.description,
    longDescription: pick('longDescription'),
    // Icons are chosen from the English name, so they stay right in every language.
    amenities: apartment.amenities.map((english, i) => ({
      label: amenitiesMatch ? translation!.amenities[i] ?? english : english,
      icon: amenityIcon(english),
    })),
  }
}
