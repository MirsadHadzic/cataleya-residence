// components/home/AmenitiesSection.tsx
import {
  Wifi, Wind, ChefHat, Car, ShieldCheck,
  Bath, Clock, MapPin, ShoppingBag, BedDouble, Lock, Tv
} from 'lucide-react'
import { getTranslations } from 'next-intl/server'

const amenities = [
  { icon: Car,          key: 'parking' },
  { icon: Wifi,         key: 'wifi' },
  { icon: ShoppingBag,  key: 'grocery' },
  { icon: ChefHat,      key: 'kitchen' },
  { icon: BedDouble,    key: 'beds' },
  { icon: Bath,         key: 'bathroom' },
  { icon: Wind,         key: 'ac' },
  { icon: Tv,           key: 'tv' },
  { icon: Lock,         key: 'entrance' },
  { icon: Clock,        key: 'checkin' },
  { icon: MapPin,       key: 'airport' },
  { icon: ShieldCheck,  key: 'safe' },
] as const

export async function AmenitiesSection() {
  const t = await getTranslations('amenities')
  return (
    <section className="section-padding bg-charcoal overflow-hidden">
      <div className="container-content">
        <div className="reveal grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          {/* Left: text */}
          <div>
            <span className="label-text text-gold block mb-5">{t('label')}</span>
            <h2 className="heading-xl text-white mb-6">
              {t('titleLine1')}
              <br />
              <em className="text-gold">{t('titleLine2')}</em>
            </h2>
            <p className="text-white/70 font-light leading-relaxed mb-8 max-w-md">
              {t('intro')}
            </p>
            <div className="h-px w-12 bg-gold" />
          </div>

          {/* Right: grid of amenities */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
            {amenities.map(({ icon: Icon, key }) => (
              <div
                key={key}
                className="group flex flex-col items-start gap-3 p-4 border border-white/8 hover:border-gold/40 transition-all duration-300"
              >
                <Icon
                  size={18}
                  className="text-gold/70 group-hover:text-gold transition-colors duration-300"
                  strokeWidth={1.5}
                />
                <span className="text-white/75 text-xs font-sans font-light leading-tight group-hover:text-white transition-colors duration-300">
                  {t(key)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
