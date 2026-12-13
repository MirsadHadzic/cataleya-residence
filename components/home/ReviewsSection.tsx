// components/home/ReviewsSection.tsx
// Shows the real Google rating with a link to read every review.
// Earlier versions showed hand-written sample reviews labelled "verified";
// those were removed because presenting invented reviews as genuine is not allowed.

import { ArrowUpRight, Star } from 'lucide-react'
import { getFormatter, getTranslations } from 'next-intl/server'
import { GOOGLE_REVIEWS } from '@/lib/reviews'

const THEME_KEYS = ['themeCleanliness', 'themeComfort', 'themeHosts', 'themeSupermarket'] as const

export async function ReviewsSection() {
  const t = await getTranslations('reviews')
  const format = await getFormatter()
  const { rating, count, url } = GOOGLE_REVIEWS
  const fullStars = Math.round(rating)
  const ratingText = format.number(rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 })

  return (
    <section id="reviews" className="section-padding bg-ivory-warm">
      <div className="container-content">
        <div className="reveal text-center mb-14">
          <span className="label-text block mb-4">{t('label')}</span>
          <h2 className="heading-xl text-charcoal mb-5">{t('title')}</h2>
          <p className="text-taupe max-w-xl mx-auto font-light leading-relaxed">{t('intro')}</p>
        </div>

        <div className="reveal max-w-3xl mx-auto bg-white border border-champagne p-8 md:p-12 grid grid-cols-1 md:grid-cols-[auto,1fr] gap-10 md:gap-14 items-center">
          {/* Rating */}
          <div className="text-center md:text-start md:pe-14 md:border-e md:border-champagne">
            <div className="font-serif text-7xl text-charcoal leading-none">{ratingText}</div>
            <div
              className="flex gap-1 mt-4 justify-center md:justify-start"
              role="img"
              aria-label={t('outOf5', { rating: ratingText })}
            >
              {Array.from({ length: 5 }, (_, i) => (
                <Star
                  key={i}
                  size={16}
                  className={i < fullStars ? 'fill-gold text-gold' : 'text-champagne-dark'}
                />
              ))}
            </div>
            <p className="mt-3 text-sm text-taupe font-sans">
              {t('count', { count })}
            </p>
          </div>

          {/* What guests mention */}
          <div>
            <p className="label-text mb-4">{t('mention')}</p>
            <ul className="flex flex-wrap gap-2">
              {THEME_KEYS.map((theme) => (
                <li
                  key={theme}
                  className="border border-champagne-dark px-4 py-2 text-sm text-charcoal-muted font-sans"
                >
                  {t(theme)}
                </li>
              ))}
            </ul>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline mt-8 text-sm"
            >
              {t('read')}
              <ArrowUpRight size={14} className="rtl:-scale-x-100" />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
