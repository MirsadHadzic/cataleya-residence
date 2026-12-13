// components/home/FaqSection.tsx
// Frequently asked questions, as an accordion that works without JavaScript,
// plus FAQPage structured data for search engines.
import { getTranslations } from 'next-intl/server'
import { Plus } from 'lucide-react'
import { FAQ_IDS } from '@/lib/locationGuide'

export async function FaqSection() {
  const t = await getTranslations('faq')
  const items = FAQ_IDS.map((id) => ({ id, q: t(`${id}Q`), a: t(`${id}A`) }))

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  }

  return (
    <section id="faq" className="section-padding bg-ivory">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <div className="container-content grid grid-cols-1 lg:grid-cols-3 gap-12 lg:gap-16">
        <div className="reveal">
          <span className="label-text block mb-4">{t('label')}</span>
          <h2 className="heading-xl text-charcoal mb-5">{t('title')}</h2>
          <p className="text-taupe font-light leading-relaxed">{t('intro')}</p>
        </div>

        <div className="lg:col-span-2 border-t border-champagne-dark">
          {items.map(({ id, q, a }) => (
            <details key={id} className="group border-b border-champagne-dark">
              <summary className="flex items-center justify-between gap-6 py-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <span className="font-serif text-xl text-charcoal">{q}</span>
                <Plus
                  size={18}
                  strokeWidth={1.5}
                  className="flex-shrink-0 text-gold-deep transition-transform duration-300 group-open:rotate-45"
                  aria-hidden="true"
                />
              </summary>
              <p className="pb-6 pe-10 text-charcoal-muted font-light leading-relaxed">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
