// app/[locale]/not-found.tsx -- branded 404 in the visitor's language
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'

export const metadata = {
  title: 'Page not found',
  robots: { index: false },
}

export default function NotFound() {
  const t = useTranslations('notFound')
  return (
    <main className="min-h-screen bg-ivory flex items-center justify-center px-5">
      <div className="text-center max-w-md">
        <Link href="/" className="inline-flex flex-col leading-none mb-10">
          <span className="text-xs font-sans font-medium tracking-[0.25em] uppercase text-gold">Cataleya</span>
          <span className="font-serif text-2xl text-charcoal">Residence</span>
        </Link>
        <span className="label-text block mb-6">404</span>
        <h1 className="heading-lg text-charcoal mb-5">{t('title')}</h1>
        <p className="text-taupe font-light leading-relaxed mb-10">{t('text')}</p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/" className="btn-primary text-sm">
            {t('home')}
          </Link>
          <Link href="/apartments" className="btn-outline text-sm">
            {t('apartments')}
          </Link>
        </div>
      </div>
    </main>
  )
}
