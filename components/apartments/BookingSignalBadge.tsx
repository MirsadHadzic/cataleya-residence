// components/apartments/BookingSignalBadge.tsx
// Subtle availability hint -- renders nothing unless the data supports it.
import { getTranslations } from 'next-intl/server'
import { AlertCircle, Clock } from 'lucide-react'
import type { BookingSignal } from '@/lib/bookingSignals'

interface Props {
  signal: BookingSignal
}

export async function BookingSignalBadge({ signal }: Props) {
  if (!signal.type) return null
  const t = await getTranslations('signal')

  if (signal.type === 'limited') {
    return (
      <div className="flex items-start gap-2 py-3 px-4 border-s-2 border-gold bg-champagne/30">
        <AlertCircle size={13} className="text-gold-deep mt-0.5 flex-shrink-0" strokeWidth={2} />
        <div>
          <p className="text-charcoal text-xs font-sans font-medium tracking-wide">
            {t('limited', { count: signal.freeNights, days: signal.windowDays })}
          </p>
          <p className="text-taupe text-xs font-sans font-light mt-0.5">{t('limitedHint')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 py-2.5 px-4 border-s-2 border-taupe-pale bg-champagne/20">
      <Clock size={12} className="text-taupe flex-shrink-0" strokeWidth={1.5} />
      <p className="text-taupe text-xs font-sans font-light">{t('recent')}</p>
    </div>
  )
}
