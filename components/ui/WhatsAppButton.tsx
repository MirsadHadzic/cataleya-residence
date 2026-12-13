// components/ui/WhatsAppButton.tsx
'use client'

import { useTranslations } from 'next-intl'
import { MessageCircle } from 'lucide-react'
import { usePathname } from '@/i18n/navigation'
import { getWhatsAppUrl } from '@/lib/utils'
import { cn } from '@/lib/utils'

export function WhatsAppButton() {
  const t = useTranslations('whatsapp')
  const pathname = usePathname()
  // Apartment pages have a sticky "Book Now" bar at the bottom on mobile,
  // so the button sits above it instead of covering it.
  const hasMobileBookingBar = /^\/apartments\/[^/]+\/?$/.test(pathname ?? '')

  return (
    <a
      href={getWhatsAppUrl(t('message'))}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        // "end" = right side, or left side on Arabic (right-to-left) pages
        'fixed end-5 z-50 flex items-center gap-2 bg-[#25D366] text-charcoal shadow-luxury-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-0.5 group',
        hasMobileBookingBar ? 'bottom-24 lg:bottom-6' : 'bottom-6'
      )}
      style={{ borderRadius: '50px', padding: '14px 20px' }}
      aria-label={t('label')}
      data-track-area="plutajuće dugme"
    >
      <MessageCircle size={20} strokeWidth={2} />
      <span className="text-xs font-sans font-medium tracking-wide hidden sm:block">{t('button')}</span>
    </a>
  )
}
