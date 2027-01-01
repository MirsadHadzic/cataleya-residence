// app/[locale]/apartments/[slug]/page.tsx
import { notFound } from 'next/navigation'
import { Metadata } from 'next'
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { languageAlternates, localePath } from '@/i18n/routing'
import { localizeApartment } from '@/lib/localizeApartment'
import { prisma } from '@/lib/prisma'
import { BookingInquiryForm } from '@/components/booking/BookingInquiryForm'
import { CalendarPing } from '@/components/booking/CalendarPing'
import { BookingSignalBadge } from '@/components/apartments/BookingSignalBadge'
import { AvailabilityCalendar } from '@/components/apartments/AvailabilityCalendar'
import { ApartmentGallery } from '@/components/apartments/ApartmentGallery'
import { ApartmentLayout } from '@/components/apartments/ApartmentLayout'
import { getLayout } from '@/lib/apartmentLayouts'
import { getBookingSignal } from '@/lib/bookingSignals'
import { getWhatsAppUrl } from '@/lib/utils'
import {
  BedDouble,
  Bath,
  Users,
  Maximize2,
  MapPin,
  ArrowLeft,
} from 'lucide-react'

// --- Types ------------------------------------------------------------------

interface Props {
  params: Promise<{ slug: string; locale: string }>
}

// --- Caching ------------------------------------------------------------------
// The page is cached, but never for more than 60 seconds, so the availability
// calendar and prices stay current. Admin actions also refresh it immediately.
export const revalidate = 60

// --- Metadata ---------------------------------------------------------------

// Small social preview of a local image, served through Next.js image optimisation.
function previewImage(src: string) {
  return src.startsWith('/')
    ? `/_next/image?url=${encodeURIComponent(src)}&w=1200&q=75`
    : src
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  const apartment = await prisma.apartment.findUnique({
    where: { slug: slug },
    select: { name: true, slug: true, tagline: true, description: true, longDescription: true, amenities: true, images: true },
  })

  if (!apartment) {
    return { title: t('apartmentNotFound') }
  }

  const title = t('apartmentTitle', { name: apartment.name })
  const { description } = localizeApartment(apartment, locale)
  const path = `/apartments/${slug}`

  return {
    title,
    description,
    alternates: { canonical: localePath(locale, path), languages: languageAlternates(path) },
    openGraph: {
      type: 'website',
      title,
      description,
      url: localePath(locale, path),
      images: apartment.images[0] ? [{ url: previewImage(apartment.images[0]) }] : [],
    },
  }
}

// --- Static Params (optional pre-rendering) ---------------------------------

export async function generateStaticParams() {
  const apartments = await prisma.apartment.findMany({
    where: { active: true },
    select: { slug: true },
  })
  return apartments.map((a) => ({ slug: a.slug }))
}

// --- Page --------------------------------------------------------------------

export default async function ApartmentDetailPage({ params }: Props) {
  const { slug, locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('apartment')
  const format = await getFormatter()

  const apartment = await prisma.apartment.findUnique({
    where: { slug: slug },
  })

  // 404 if not found or inactive
  if (!apartment || !apartment.active) {
    notFound()
  }

  const [signal, connected, seasons, confirmedRanges, blockedRanges] = await Promise.all([
    getBookingSignal(apartment.id),
    prisma.channelFeed.count({ where: { importUrl: { not: null } } }),
    // Seasonal prices, so the guest sees the same nightly price the hosts will confirm.
    prisma.seasonPrice.findMany({
      where: { apartmentId: apartment.id, endDate: { gt: new Date() } },
      select: { label: true, startDate: true, endDate: true, pricePerNight: true },
      orderBy: { startDate: 'desc' },
    }).then((rows) =>
      rows.map((s) => ({
        label: s.label,
        start: s.startDate.toISOString().split('T')[0],
        end: s.endDate.toISOString().split('T')[0],
        pricePerNight: s.pricePerNight,
      }))
    ),
    // Only confirmed bookings block the public calendar (pending inquiries do not hold dates)
    prisma.booking.findMany({
      where: {
        apartmentId: apartment.id,
        status: 'CONFIRMED',
        checkOut: { gte: new Date() },
      },
      select: { checkIn: true, checkOut: true },
      orderBy: { checkIn: 'asc' },
    }).then((rows) =>
      rows.map((r) => ({
        checkIn:  r.checkIn.toISOString().split('T')[0],
        checkOut: r.checkOut.toISOString().split('T')[0],
      }))
    ),
    // Dates blocked in the admin are unavailable too, so the calendar matches the form check.
    prisma.blockedDate.findMany({
      where: { apartmentId: apartment.id, endDate: { gte: new Date() } },
      select: { startDate: true, endDate: true },
    }).then((rows) =>
      rows.map((r) => ({
        checkIn:  r.startDate.toISOString().split('T')[0],
        checkOut: r.endDate.toISOString().split('T')[0],
      }))
    ),
  ])

  const bookedRanges = [...confirmedRanges, ...blockedRanges]
  const layout = getLayout(apartment.slug)

  // With seasonal prices the card shows the lowest nightly price ("from").
  const lowestPrice = Math.min(apartment.pricePerNight, ...seasons.map((s) => s.pricePerNight))
  const priceFormatted = format.number(lowestPrice, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
  const texts = localizeApartment(apartment, locale)

  return (
    <>
      {/* -- Image Gallery --------------------------------------- */}
      <ApartmentGallery images={apartment.images} name={apartment.name} />
      {connected > 0 && <CalendarPing />}

      {/* -- Main Content ---------------------------------------- */}
      <div className="container-content py-12 pb-28 md:py-16 md:pb-32">

        {/* Back link */}
        <Link
          href="/apartments"
          className="inline-flex items-center gap-2 text-taupe text-xs font-sans tracking-widest uppercase mb-10 hover:text-gold transition-colors duration-300"
        >
          <ArrowLeft size={13} strokeWidth={1.5} className="rtl:-scale-x-100" />
          {t('allApartments')}
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 lg:gap-16">

          {/* -- Left: Details ------------------------------------ */}
          <div className="lg:col-span-2 space-y-12">

            {/* Header */}
            <div>
              {texts.tagline && (
                <span className="label-text block mb-3">{texts.tagline}</span>
              )}
              <h1 className="heading-xl text-charcoal mb-4">{apartment.name}</h1>

              <div className="flex items-center gap-2 text-taupe text-sm font-sans font-light mb-8">
                <MapPin size={13} className="text-gold" strokeWidth={1.5} />
                {apartment.location}
              </div>

              {/* Specs row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-8 border-t border-b border-champagne">
                {[
                  {
                    icon: BedDouble,
                    label: t('bedrooms'),
                    value: apartment.bedrooms,
                  },
                  {
                    icon: Bath,
                    label: t('bathrooms'),
                    value: apartment.bathrooms,
                  },
                  {
                    icon: Users,
                    label: t('maxGuests'),
                    value: t('upTo', { count: apartment.maxGuests }),
                  },
                  {
                    icon: Maximize2,
                    label: t('size'),
                    value: apartment.size ? `${apartment.size} m²` : t('spacious'),
                  },
                ].map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex flex-col gap-2">
                    <Icon size={16} className="text-gold" strokeWidth={1.5} />
                    <span className="text-charcoal font-sans text-sm font-light">
                      {value}
                    </span>
                    <span className="text-taupe font-sans text-xs tracking-widest uppercase">
                      {label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Description */}
            <div className="reveal">
              <h2 className="font-serif text-2xl text-charcoal mb-5">
                {t('about')}
              </h2>
              <div className="space-y-4">
                {(texts.longDescription || texts.description)
                  .split('\n\n')
                  .map((paragraph, i) => (
                    <p
                      key={i}
                      className="text-taupe font-light leading-relaxed text-base"
                    >
                      {paragraph}
                    </p>
                  ))}
              </div>
            </div>

            {/* Rooms and beds */}
            {layout && (
              <ApartmentLayout
                layout={layout}
                size={apartment.size}
                bedrooms={apartment.bedrooms}
                bathrooms={apartment.bathrooms}
                maxGuests={apartment.maxGuests}
              />
            )}

            {/* Amenities */}
            {texts.amenities.length > 0 && (
              <div className="reveal">
                <h2 className="font-serif text-2xl text-charcoal mb-6">
                  {t('amenities')}
                </h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {texts.amenities.map(({ label: amenity, icon: Icon }) => {
                    return (
                      <li key={amenity} className="tile flex items-center gap-3 px-4 py-3">
                        <span className="icon-badge" aria-hidden="true">
                          <Icon size={16} strokeWidth={1.5} />
                        </span>
                        <span className="text-charcoal-muted text-sm font-sans font-light">
                          {amenity}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            {/* Availability calendar */}
            <AvailabilityCalendar bookedRanges={bookedRanges} />

          </div>

          {/* -- Right: Price + Booking Form ---------------------- */}
          <div className="lg:col-span-1">
            <div className="sticky top-28">

              {/* Price card -- target of the mobile "Book Now" button */}
              <div
                id="booking"
                className="mb-4 scroll-mt-28"
                style={{ background: '#F8F5EF', border: '1px solid #E8E0D2', padding: '2rem' }}
              >
                <div className="flex items-baseline gap-2 mb-1">
                  {seasons.length > 0 && (
                    <span className="text-sm font-sans font-light text-taupe">{t('from')}</span>
                  )}
                  <span className="font-serif text-5xl font-semibold" style={{ color: '#1A1A1A' }}>
                    {priceFormatted}
                  </span>
                  <span className="text-sm font-sans font-light text-taupe">
                    {t('perNight')}
                  </span>
                </div>
                <p className="text-xs font-sans font-light mb-4 text-taupe">
                  {t('bookDirect')}
                </p>

                {/* Social proof signal -- renders nothing if no data */}
                <BookingSignalBadge signal={signal} />

                <div className="h-px mt-4 mb-6" style={{ background: '#E8E0D2' }} />

                {/* Real booking form -- connected to database */}
                <BookingInquiryForm
                  apartmentId={apartment.id}
                  apartmentName={apartment.name}
                  maxGuests={apartment.maxGuests}
                  pricePerNight={apartment.pricePerNight}
                  seasons={seasons}
                />
              </div>

              {/* WhatsApp alternative */}
              <a
                href={getWhatsAppUrl(t('whatsappMessage', { name: apartment.name }))}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline w-full justify-center text-sm"
                data-track-area="stranica apartmana"
              >
                {t('contactWhatsApp')}
              </a>

            </div>
          </div>

        </div>
      </div>

      {/* -- Mobile sticky bar ----------------------------------- */}
      <div className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-ivory border-t border-champagne shadow-luxury-lg">
        <div className="flex items-center justify-between px-5 py-4">
          <div>
            <div className="font-serif text-xl text-charcoal">
              {seasons.length > 0 && <span className="text-xs font-sans text-taupe me-1">{t('from')}</span>}
              {priceFormatted}
            </div>
            <div className="text-taupe text-xs font-sans font-light">{t('perNightShort')}</div>
          </div>
          <a
            href="#booking"
            className="btn-primary text-xs px-6 py-3"
          >
            {t('bookNow')}
          </a>
        </div>
      </div>
    </>
  )
}
