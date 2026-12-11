// app/(public)/page.tsx
import { Metadata } from 'next'
import { HeroSection } from '@/components/home/HeroSection'
import { FeaturedApartments } from '@/components/home/FeaturedApartments'
import { ExperienceSection } from '@/components/home/ExperienceSection'
import { AmenitiesSection } from '@/components/home/AmenitiesSection'
import { ReviewsSection } from '@/components/home/ReviewsSection'
import { LocationSection } from '@/components/home/LocationSection'
import { CtaSection } from '@/components/home/CtaSection'
import { prisma } from '@/lib/prisma'
import {
  ADDRESS,
  CONTACT,
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  LINKS,
  SITE_NAME,
  SITE_URL,
} from '@/lib/site'

export const metadata: Metadata = {
  title: { absolute: DEFAULT_TITLE },
  description: DEFAULT_DESCRIPTION,
  alternates: { canonical: '/' },
}

// Cached and refreshed every 5 minutes; admin changes to apartments refresh it immediately.
export const revalidate = 300

async function getLodgingJsonLd() {
  const apartments = await prisma.apartment.findMany({
    where: { active: true },
    select: { pricePerNight: true },
  })
  const prices = apartments.map((a) => a.pricePerNight)

  return {
    '@context': 'https://schema.org',
    '@type': 'LodgingBusiness',
    name: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    url: `${SITE_URL}/`,
    image: `${SITE_URL}/images/apartments/president-suite/hero.jpg`,
    telephone: CONTACT.phoneDisplay,
    email: CONTACT.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: ADDRESS.street,
      postalCode: ADDRESS.postalCode,
      addressLocality: ADDRESS.locality,
      addressRegion: 'Sarajevo Canton',
      addressCountry: ADDRESS.countryCode,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: ADDRESS.latitude,
      longitude: ADDRESS.longitude,
    },
    hasMap: LINKS.googleMaps,
    sameAs: [LINKS.instagram, LINKS.googleMaps],
    ...(prices.length > 0
      ? { priceRange: `€${Math.min(...prices)}–€${Math.max(...prices)} per night` }
      : {}),
    amenityFeature: ['Free private parking', 'Wi-Fi', 'Air conditioning', 'Fully equipped kitchen'].map(
      (name) => ({ '@type': 'LocationFeatureSpecification', name, value: true })
    ),
  }
}

export default async function HomePage() {
  const jsonLd = await getLodgingJsonLd()

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <HeroSection />
      <FeaturedApartments />
      <ExperienceSection />
      <AmenitiesSection />
      <ReviewsSection />
      <LocationSection />
      <CtaSection />
    </>
  )
}
