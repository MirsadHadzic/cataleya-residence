// components/home/SarajevoGuide.tsx
// "What to see": a short guide to Sarajevo and the mountains, the start of a future blog.
import { getTranslations } from 'next-intl/server'
import { ArrowUpRight, Clock } from 'lucide-react'
import { SIGHTS } from '@/lib/locationGuide'

export async function SarajevoGuide() {
  const t = await getTranslations('sarajevo')

  return (
    <section id="sarajevo" className="section-padding bg-charcoal">
      <div className="container-content">
        <div className="reveal max-w-2xl mb-12 md:mb-16">
          <span className="label-text text-gold block mb-4">{t('label')}</span>
          <h2 className="heading-xl text-white mb-5">{t('title')}</h2>
          <p className="text-white/70 font-light leading-relaxed">{t('intro')}</p>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-white/10 border border-white/10">
          {SIGHTS.map((sight, i) => (
            <li key={sight.id} className="reveal bg-charcoal p-8 flex flex-col">
              <span className="font-serif text-4xl text-gold/50 mb-6" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className="font-serif text-2xl text-white mb-3">{t(`${sight.id}Title`)}</h3>
              <p className="text-white/70 text-sm font-light leading-relaxed flex-1">{t(`${sight.id}Text`)}</p>
              <div className="mt-6 flex items-center justify-between gap-4">
                <span className="flex items-center gap-2 text-xs text-white/70 font-sans">
                  <Clock size={13} strokeWidth={1.5} className="text-gold" aria-hidden="true" />
                  {t(`${sight.id}Time`)}
                </span>
                <a
                  href={sight.maps}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-gold text-xs font-sans tracking-widest uppercase hover:text-white transition-colors"
                >
                  {t('openInMaps')}
                  <ArrowUpRight size={13} aria-hidden="true" className="rtl:-scale-x-100" />
                </a>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
