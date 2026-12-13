// app/[locale]/(public)/page.tsx
import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { HeroSection } from '@/components/home/HeroSection'
import { FeaturedApartments } from '@/components/home/FeaturedApartments'
import { ExperienceSection } from '@/components/home/ExperienceSection'
import { AmenitiesSection } from '@/components/home/AmenitiesSection'
import { ReviewsSection } from '@/components/home/ReviewsSection'
import { GettingHere } from '@/components/home/GettingHere'
import { NearbySection } from '@/components/home/NearbySection'
import { SarajevoGuide } from '@/components/home/SarajevoGuide'
import { FaqSection } from '@/components/home/FaqSection'
import { CtaSection } from '@/components/home/CtaSection'
import { prisma } from '@/lib/prisma'
import { ADDRESS, CONTACT, LINKS, SITE_NAME, SITE_URL } from '@/lib/site'
import { languageAlternates, localePath } from '@/i18n/routing'

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return {
    title: { absolute: t('defaultTitle') },
    description: t('defaultDescription'),
    alternates: { canonical: localePath(locale, '/'), languages: languageAlternates('/') },
  }
}

// Cached and refreshed every 5 minutes; admin changes to apartments refresh it immediately.
export const revalidate = 300

async function getLodgingJsonLd(locale: string, description: string) {
  const apartments = await prisma.apartment.findMany({
    where: { active: true },
    select: { pricePerNight: true },
  })
  const prices = apartments.map((a) => a.pricePerNight)

  return {
    '@context': 'https://schema.org',
    '@type': 'LodgingBusiness',
    name: SITE_NAME,
    description,
    url: `${SITE_URL}${localePath(locale, '/')}`,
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

export default async function HomePage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('meta')
  const jsonLd = await getLodgingJsonLd(locale, t('defaultDescription'))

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
      <GettingHere />
      <NearbySection />
      <SarajevoGuide />
      <FaqSection />
      <CtaSection />
    </>
  )
}
