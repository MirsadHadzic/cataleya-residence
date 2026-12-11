// components/home/ReviewsSection.tsx
// Shows the real Google rating with a link to read every review.
// Earlier versions showed hand-written sample reviews labelled "verified";
// those were removed because presenting invented reviews as genuine is not allowed.

import { ArrowUpRight, Star } from 'lucide-react'
import { GOOGLE_REVIEWS } from '@/lib/reviews'

export function ReviewsSection() {
  const { rating, count, url, themes } = GOOGLE_REVIEWS
  const fullStars = Math.round(rating)

  return (
    <section id="reviews" className="section-padding bg-ivory-warm">
      <div className="container-content">
        <div className="reveal text-center mb-14">
          <span className="label-text block mb-4">Guest reviews</span>
          <h2 className="heading-xl text-charcoal mb-5">What guests say</h2>
          <p className="text-taupe max-w-xl mx-auto font-light leading-relaxed">
            Guests rate their stay on our Google profile. Every review can be read there in full.
          </p>
        </div>

        <div className="reveal max-w-3xl mx-auto bg-white border border-champagne p-8 md:p-12 grid grid-cols-1 md:grid-cols-[auto,1fr] gap-10 md:gap-14 items-center">
          {/* Rating */}
          <div className="text-center md:text-left md:pr-14 md:border-r md:border-champagne">
            <div className="font-serif text-7xl text-charcoal leading-none">{rating.toFixed(1)}</div>
            <div
              className="flex gap-1 mt-4 justify-center md:justify-start"
              role="img"
              aria-label={`${rating.toFixed(1)} out of 5 stars`}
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
              {count} reviews on Google
            </p>
          </div>

          {/* What guests mention */}
          <div>
            <p className="label-text mb-4">Guests mention most</p>
            <ul className="flex flex-wrap gap-2">
              {themes.map((theme) => (
                <li
                  key={theme}
                  className="border border-champagne-dark px-4 py-2 text-sm text-charcoal-muted font-sans"
                >
                  {theme}
                </li>
              ))}
            </ul>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline mt-8 text-sm"
            >
              Read reviews on Google
              <ArrowUpRight size={14} />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
