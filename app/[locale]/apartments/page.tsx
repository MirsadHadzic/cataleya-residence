// app/[locale]/apartments/page.tsx
import type { Metadata } from 'next'
import Image from 'next/image'
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server'
import { ArrowRight } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { languageAlternates, localePath } from '@/i18n/routing'
import { prisma } from '@/lib/prisma'
import { localizeApartment } from '@/lib/localizeApartment'
import { ApartmentFacts } from '@/components/apartments/ApartmentFacts'

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return {
    title: t('apartmentsTitle'),
    description: t('apartmentsDescription'),
    alternates: { canonical: localePath(locale, '/apartments'), languages: languageAlternates('/apartments') },
  }
}

// Cached and refreshed every 5 minutes; admin changes to apartments refresh it immediately.
export const revalidate = 300

const FALLBACK_IMAGE = '/images/apartments/president-suite/hero.jpg'

export default async function ApartmentsPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('apartmentsPage')
  const format = await getFormatter()

  const apartments = await prisma.apartment.findMany({
    where: { active: true },
    orderBy: [{ featured: 'desc' }, { name: 'asc' }],
  })

  return (
    <>
      {/* Page Hero */}
      <div className="pt-40 pb-20 md:pt-48 md:pb-24 bg-ivory-warm text-center">
        <span className="label-text block mb-4">{t('label')}</span>
        <h1 className="heading-xl text-charcoal mb-4">{t('title')}</h1>
        <p className="text-taupe font-light max-w-lg mx-auto leading-relaxed">{t('intro')}</p>
      </div>

      {/* Apartments */}
      <section className="section-padding bg-ivory">
        <div className="container-content">
          {apartments.length === 0 ? (
            <div className="text-center py-24 text-taupe font-sans font-light">{t('empty')}</div>
          ) : (
            <div className="space-y-24 md:space-y-32">
              {apartments.map((apt, i) => {
                const texts = localizeApartment(apt, locale)
                return (
                  <div key={apt.id} className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">
                    {/* Image -- always uses images[0] as cover, preserves order */}
                    <div className={`reveal relative ${i % 2 !== 0 ? 'lg:order-2' : ''}`}>
                      <div className="relative aspect-[4/3] overflow-hidden group">
                        <Image
                          src={apt.images[0] ?? FALLBACK_IMAGE}
                          alt={apt.name}
                          fill
                          className="object-cover transition-transform duration-700 group-hover:scale-105"
                          sizes="(max-width: 1024px) 100vw, 50vw"
                        />
                      </div>
                      {apt.images[1] && (
                        <div className="absolute -bottom-6 -end-6 w-32 h-24 overflow-hidden hidden md:block border-2 border-ivory shadow-luxury">
                          <Image src={apt.images[1]} alt="" fill className="object-cover" sizes="128px" />
                        </div>
                      )}
                    </div>

                    {/* Content */}
                    <div className={`reveal ${i % 2 !== 0 ? 'lg:order-1' : ''}`}>
                      {texts.tagline && <span className="label-text text-taupe block mb-4">{texts.tagline}</span>}
                      <h2 className="heading-lg text-charcoal mb-4">{apt.name}</h2>

                      <div className="flex items-baseline gap-2 mb-6">
                        <span className="font-serif text-3xl text-gold-deep">
                          {format.number(apt.pricePerNight, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}
                        </span>
                        <span className="text-taupe text-sm font-sans font-light">{t('perNight')}</span>
                      </div>

                      <p className="text-taupe font-light leading-relaxed mb-8">{texts.description}</p>

                      {/* Key facts */}
                      <ApartmentFacts
                        slug={apt.slug}
                        size={apt.size}
                        maxGuests={apt.maxGuests}
                        bedrooms={apt.bedrooms}
                        className="mb-8 pb-8 border-b border-champagne"
                      />

                      {/* Amenities preview */}
                      <div className="flex flex-wrap gap-2 mb-8">
                        {texts.amenities.slice(0, 5).map((a) => (
                          <span key={a.label} className="text-xs text-taupe border border-champagne-dark px-3 py-1 font-sans font-light">
                            {a.label}
                          </span>
                        ))}
                        {texts.amenities.length > 5 && (
                          <span className="text-xs text-taupe font-sans font-light px-3 py-1">
                            {t('more', { count: texts.amenities.length - 5 })}
                          </span>
                        )}
                      </div>

                      <Link href={`/apartments/${apt.slug}`} className="btn-primary inline-flex items-center gap-2 text-sm">
                        {t('view')}
                        <ArrowRight size={14} className="rtl:-scale-x-100" />
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>
    </>
  )
}
