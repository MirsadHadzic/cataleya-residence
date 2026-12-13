// components/home/ExperienceSection.tsx
import Image from 'next/image'
import { getTranslations } from 'next-intl/server'
import { prisma } from '@/lib/prisma'

export async function ExperienceSection() {
  const t = await getTranslations('experience')
  // Guest capacity comes from the apartments in the database, so the claim stays true.
  const apartments = await prisma.apartment.findMany({
    where: { active: true },
    select: { maxGuests: true },
  })
  const maxGuests = apartments.length > 0 ? Math.max(...apartments.map((a) => a.maxGuests)) : 0

  const pillars = [
    { number: '01', title: t('pillar1Title'), description: t('pillar1Text') },
    { number: '02', title: t('pillar2Title'), description: t('pillar2Text') },
    { number: '03', title: t('pillar3Title'), description: t('pillar3Text', { count: maxGuests }) },
  ]

  const points = [
    t('pointAirport'),
    t('pointParking'),
    t('pointGrocery'),
    t('pointCapacity', { count: maxGuests }),
    t('pointQuiet'),
  ]

  return (
    <section id="experience" className="section-padding bg-champagne/40">
      <div className="container-content">
        {/* Editorial layout: image left, text right */}
        <div className="reveal grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-20 items-center mb-24">
          {/* Image */}
          <div className="relative">
            <div className="relative aspect-[4/5] overflow-hidden">
              {/* Folder name is case-sensitive on Vercel: "Cataleya-1", not "cataleya-1". */}
              <Image
                src="/images/apartments/Cataleya-1/livingroom0.jpg"
                alt={t('imageAlt')}
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
            </div>
            {/* Floating accent card */}
            <div className="absolute -bottom-6 -end-6 bg-charcoal px-8 py-6 hidden md:block">
              <div className="font-serif text-3xl text-white mb-1">2024</div>
              <div className="text-white/60 text-xs tracking-widest uppercase font-sans">{t('established')}</div>
            </div>
          </div>

          {/* Text */}
          <div>
            <span className="label-text block mb-5">{t('label')}</span>
            <h2 className="heading-xl text-charcoal mb-8">
              {t('titleLine1')}
              <br />
              <em className="text-gold-deep">{t('titleLine2')}</em>
            </h2>
            <div className="space-y-4 text-taupe font-light leading-relaxed">
              {points.map((point) => (
                <div key={point} className="flex items-start gap-3">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-gold flex-shrink-0" />
                  <span>{point}</span>
                </div>
              ))}
            </div>
            <div className="mt-8 h-px w-12 bg-gold" />
          </div>
        </div>

        {/* Three pillars */}
        <div className="reveal grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-8 lg:gap-16 pt-12 border-t border-champagne-dark">
          {pillars.map((pillar) => (
            <div key={pillar.number}>
              <div className="font-serif text-5xl text-gold/20 mb-4" aria-hidden="true">{pillar.number}</div>
              <h3 className="font-serif text-xl text-charcoal mb-4">{pillar.title}</h3>
              <p className="text-taupe text-sm font-light leading-relaxed">{pillar.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
