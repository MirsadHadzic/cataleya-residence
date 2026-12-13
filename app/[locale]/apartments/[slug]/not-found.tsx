// app/[locale]/apartments/[slug]/not-found.tsx
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'

export default function ApartmentNotFound() {
  const t = useTranslations('apartment')
  return (
    <div className="min-h-screen bg-ivory flex items-center justify-center px-5">
      <div className="text-center max-w-md">
        <span className="label-text block mb-6">404</span>
        <h1 className="heading-lg text-charcoal mb-5">{t('notFoundTitle')}</h1>
        <p className="text-taupe font-light leading-relaxed mb-10">{t('notFoundText')}</p>
        <Link href="/apartments" className="btn-primary text-sm">
          {t('notFoundBack')}
        </Link>
      </div>
    </div>
  )
}
