// components/home/CtaSection.tsx
import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import Image from 'next/image'
import { getWhatsAppUrl } from '@/lib/utils'

export async function CtaSection() {
  const t = await getTranslations('cta')
  const tw = await getTranslations('whatsapp')
  const whatsappUrl = getWhatsAppUrl(tw('ctaMessage'))

  return (
    <section id="contact" className="relative overflow-hidden">
      {/* Background: our own living room (no stock photography) */}
      <div className="absolute inset-0">
        <Image
          src="/images/apartments/president-suite/hero111.jpg"
          alt=""
          fill
          className="object-cover"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-charcoal/85" />
      </div>

      <div className="reveal relative z-10 container-narrow text-center py-28 md:py-36">
        <span className="label-text text-gold block mb-6">{t('label')}</span>
        <h2 className="heading-xl text-white mb-6">
          {t('titleLine1')}
          <br />
          <em className="text-gold">{t('titleLine2')}</em>
        </h2>
        <p className="text-white/75 font-light leading-relaxed mb-12 max-w-md mx-auto">
          {t('intro')}
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/apartments" className="btn-primary text-sm">
            {t('viewApartments')}
          </Link>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-outline-white text-sm"
          >
            {t('whatsapp')}
          </a>
        </div>

        <p className="mt-8 text-white/60 text-xs font-sans tracking-wide">
          {t('promise')}
        </p>
      </div>
    </section>
  )
}
