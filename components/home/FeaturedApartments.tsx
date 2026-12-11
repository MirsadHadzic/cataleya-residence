// components/home/FeaturedApartments.tsx
import { getFormatter, getLocale, getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import Image from 'next/image'
import { prisma } from '@/lib/prisma'
import { localizeApartment } from '@/lib/localizeApartment'
import { ArrowRight } from 'lucide-react'
import { ApartmentFacts } from '@/components/apartments/ApartmentFacts'

const FALLBACK_IMAGE = '/images/apartments/president-suite/hero.jpg'

// Shorten at a word boundary so cards never end mid-word.
function excerpt(text: string, max = 150) {
  if (text.length <= max) return text
  const cut = text.lastIndexOf(' ', max)
  return text.slice(0, cut > 40 ? cut : max).replace(/[,.;:–-]+$/, '') + '…'
}

// React Server Component. The page is cached (ISR) and refreshed when apartments change in the admin.
export async function FeaturedApartments() {
  const t = await getTranslations('featured')
  const locale = await getLocale()
  const format = await getFormatter()
  const apartments = await prisma.apartment.findMany({
    where: { featured: true, active: true },
    orderBy: { name: 'asc' }, // Cataleya 1, 2, 3
    take: 6, // supports up to 6 featured apartments as we scale
  })

  if (apartments.length === 0) return null

  return (
    <section id="apartments" className="section-padding bg-ivory">
      <div className="container-content">
        {/* Section header */}
        <div className="reveal text-center mb-16 md:mb-20">
          <span className="label-text block mb-4">{t('label')}</span>
          <h2 className="heading-xl text-charcoal mb-6">{t('title')}</h2>
          <p className="text-taupe max-w-xl mx-auto text-base font-light leading-relaxed">{t('intro')}</p>
          <span className="gold-divider-short mx-auto mt-8 block" />
        </div>

        {/* Apartments grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-10">
          {apartments.map((apt, i) => (
            <ApartmentCard
              key={apt.id}
              apartment={apt}
              index={i}
              texts={localizeApartment(apt, locale)}
              priceLabel={t('fromPerNight', { price: format.number(apt.pricePerNight, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }) })}
              detailsLabel={t('viewDetails')}
            />
          ))}
        </div>

        {/* CTA */}
        <div className="text-center mt-14">
          <Link href="/apartments" className="btn-outline inline-flex items-center gap-2">
            {t('viewAll')}
            <ArrowRight size={14} className="rtl:-scale-x-100" />
          </Link>
        </div>
      </div>
    </section>
  )
}

interface CardProps {
  apartment: { slug: string; name: string; images: string[]; size: number | null; maxGuests: number; bedrooms: number }
  index: number
  texts: { tagline: string | null; description: string }
  priceLabel: string
  detailsLabel: string
}

function ApartmentCard({ apartment, index, texts, priceLabel, detailsLabel }: CardProps) {
  // Safe image: use first image if available, fallback to placeholder
  const coverImage = apartment.images && apartment.images.length > 0
    ? apartment.images[0]
    : FALLBACK_IMAGE

  return (
    <Link
      href={`/apartments/${apartment.slug}`}
      className="reveal group block"
    >
      {/* Image */}
      <div className="relative overflow-hidden aspect-[4/5] mb-6">
        <Image
          src={coverImage}
          alt={apartment.name}
          fill
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
        {/* Price */}
        <div className="absolute top-4 start-4 bg-ivory/90 backdrop-blur-sm px-3 py-1.5 shadow-luxury">
          <span className="text-charcoal text-xs font-sans tracking-wide">{priceLabel}</span>
        </div>
        {/* Number, decorative */}
        <span className="absolute bottom-3 end-4 font-serif text-5xl text-white/80 leading-none select-none" aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </span>
      </div>

      {/* Content */}
      <div>
        {texts.tagline && (
          <span className="label-text text-taupe block mb-2">{texts.tagline}</span>
        )}
        <h3 className="heading-md text-charcoal mb-3 group-hover:text-gold-deep transition-colors duration-300">
          {apartment.name}
        </h3>
        <p className="text-taupe text-sm font-light leading-relaxed mb-5">
          {excerpt(texts.description)}
        </p>

        <ApartmentFacts
          slug={apartment.slug}
          size={apartment.size}
          maxGuests={apartment.maxGuests}
          bedrooms={apartment.bedrooms}
        />

        {/* CTA */}
        <div className="mt-6 flex items-center gap-2 text-gold-deep text-xs font-sans font-500 tracking-widest uppercase group-hover:gap-3 transition-all duration-300">
          {detailsLabel}
          <ArrowRight size={12} className="rtl:-scale-x-100" />
        </div>
      </div>
    </Link>
  )
}
