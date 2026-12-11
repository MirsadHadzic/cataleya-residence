// components/home/HeroSection.tsx
import Image from 'next/image'
import { getTranslations } from 'next-intl/server'
import { Car, Plane, Tag, ShoppingBag } from 'lucide-react'
import { Link } from '@/i18n/navigation'

export async function HeroSection() {
  const t = await getTranslations('hero')
  const trustItems = [
    { icon: Car, label: t('trustParking') },
    { icon: Plane, label: t('trustAirport') },
    { icon: Tag, label: t('trustDirect') },
    { icon: ShoppingBag, label: t('trustGrocery') },
  ]

  return (
    <section className="relative h-screen min-h-[600px] max-h-[960px] flex items-end overflow-hidden">

      {/* Background image -- local hero photo, slowly zooming out on load */}
      <div className="absolute inset-0 hero-zoom">
        <Image
          src="/images/apartments/president-suite/hero.jpg"
          alt={t('imageAlt')}
          fill
          priority
          quality={90}
          className="object-cover object-center"
          sizes="100vw"
        />
        {/* Strong bottom-up gradient for text readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/10" />
        {/* Subtle warm vignette */}
        <div className="absolute inset-0 bg-gradient-to-tr from-black/20 via-transparent to-transparent" />
      </div>

      {/* Content */}
      <div className="relative z-10 container-content w-full pb-16 md:pb-24 lg:pb-28">
        <div className="max-w-2xl">

          {/* Eyebrow */}
          <div className="flex items-center gap-3 mb-5">
            <span className="h-px w-8 bg-gold flex-shrink-0" />
            <span className="label-text text-gold/90 tracking-widest">{t('eyebrow')}</span>
          </div>

          {/* Headline */}
          <h1 className="heading-display text-white mb-5 leading-tight">
            {t('titleLine1')}
            <br />
            <em className="text-gold not-italic">{t('titleLine2')}</em>
          </h1>

          {/* Subheadline */}
          <p className="text-white/75 text-base md:text-lg font-light leading-relaxed mb-9 max-w-lg">
            {t('subtitle')}
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Link href="/apartments" className="btn-primary text-sm">
              {t('ctaPrimary')}
            </Link>
            <Link href="/apartments" className="btn-outline-white text-sm">
              {t('ctaSecondary')}
            </Link>
          </div>

          {/* Trust signals */}
          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3">
            {trustItems.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2">
                <Icon size={13} className="text-gold/80 flex-shrink-0" strokeWidth={1.5} />
                <span className="text-white/60 text-xs font-sans font-light tracking-wide">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Scroll indicator */}
      <div className="absolute bottom-8 end-8 z-10 hidden md:flex flex-col items-center gap-2" aria-hidden="true">
        <span
          className="text-white/30 text-xs tracking-[0.2em] uppercase font-sans"
          style={{ writingMode: 'vertical-rl' }}
        >
          {t('scroll')}
        </span>
        <div className="w-px h-12 bg-gradient-to-b from-white/30 to-transparent" />
      </div>
    </section>
  )
}
