'use client'

import { useLocale, useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { useActionState, useState, useCallback, useEffect, useRef } from 'react'
import type { ChangeEvent } from 'react'
import { submitBookingInquiry, BookingFormState } from '@/actions/booking'
import { CheckCircle, AlertCircle, Loader2, MessageCircle, Phone } from 'lucide-react'
import { getWhatsAppUrl } from '@/lib/utils'
import { CONTACT } from '@/lib/site'
import { EVENTS, trackEvent } from '@/lib/analytics'
import { currentVisit } from '@/lib/visit'

// --- Props -------------------------------------------------------------------

export interface SeasonPriceOption {
  label: string
  start: string // YYYY-MM-DD, inclusive
  end: string   // YYYY-MM-DD, exclusive
  pricePerNight: number
}

interface Props {
  apartmentId: string
  apartmentName: string
  maxGuests: number
  pricePerNight: number
  seasons?: SeasonPriceOption[]
}

// --- Helpers -----------------------------------------------------------------

function getTodayTomorrow() {
  const today = new Date()
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  const fmt = (d: Date) => {
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  return { today: fmt(today), tomorrow: fmt(tomorrow) }
}

// "14 March 2026" in the page language
function formatLong(dateStr: string, locale: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
}

// "14 Mar"
function formatShort(dateStr: string, locale: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
}

function getNights(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0
  const diff = new Date(checkOut).getTime() - new Date(checkIn).getTime()
  return Math.max(0, Math.round(diff / (1000 * 60 * 60 * 24)))
}

function formatPrice(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-IE' : locale, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 0,
  }).format(amount)
}

// Same rule the hosts use when they confirm a request: the season that covers
// the check-in date sets the nightly price; otherwise the base price applies.
function nightlyPriceFor(checkIn: string, base: number, seasons: SeasonPriceOption[]) {
  const season = seasons.find((s) => s.start <= checkIn && checkIn < s.end)
  return season ? { price: season.pricePerNight, label: season.label } : { price: base, label: null }
}

// Viber SVG icon (not in lucide)
function ViberIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2C6.48 2 2 6.02 2 11c0 2.7 1.14 5.14 2.99 6.89L4 22l4.23-1.11A10.03 10.03 0 0 0 12 22c5.52 0 10-4.02 10-9s-4.48-9-10-9z" />
      <path d="M8 10.5c.5 2 2 3.5 4 4" />
      <path d="M14.5 15c.28-.1.54-.24.76-.44.48-.44.74-1.06.74-1.7v-.36c0-.96-.78-1.5-1.5-1.5h-.5" />
    </svg>
  )
}

// --- Initial state -----------------------------------------------------------

const initialState: BookingFormState = {
  success: false,
  message: '',
}

const labelClass = 'block text-xs font-sans tracking-widest uppercase text-taupe mb-1.5'

// --- Component ---------------------------------------------------------------

export function BookingInquiryForm({
  apartmentId,
  apartmentName,
  maxGuests,
  pricePerNight,
  seasons = [],
}: Props) {
  const t = useTranslations('booking')
  const locale = useLocale()
  const [state, formAction, isPending] = useActionState(submitBookingInquiry, initialState)
  const { today, tomorrow } = getTodayTomorrow()

  // Controlled date/guest state for stay summary
  const [checkIn, setCheckIn] = useState(today)
  const [checkOut, setCheckOut] = useState(tomorrow)
  const [guests, setGuests] = useState(1)

  // Submitted values (captured on submit for success state WhatsApp link)
  const [submitted, setSubmitted] = useState({
    checkIn: today,
    checkOut: tomorrow,
    guests: 1,
  })

  // Guest details live in state so they survive an error answer from the server
  // (for example "dates not available"): React empties uncontrolled fields after
  // every form submission, which made guests type everything again.
  const [contact, setContact] = useState({ name: '', email: '', phone: '', message: '' })
  const setField =
    (field: keyof typeof contact) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setContact((current) => ({ ...current, [field]: e.target.value }))

  // Visit statistics (Umami): request started, request sent, or dates already taken.
  // No names, e-mails or phone numbers are sent, only the apartment, nights and guests.
  const startedRef = useRef(false)
  const submittedRef = useRef(submitted)
  submittedRef.current = submitted

  const markStarted = () => {
    if (startedRef.current) return
    startedRef.current = true
    trackEvent(EVENTS.inquiryStarted, { apartman: apartmentName })
  }

  useEffect(() => {
    if (state.success) {
      const sent = submittedRef.current
      trackEvent(EVENTS.inquirySent, {
        apartman: apartmentName,
        nocenja: getNights(sent.checkIn, sent.checkOut),
        gosti: sent.guests,
      })
    } else if (state.code === 'UNAVAILABLE') {
      trackEvent(EVENTS.datesTaken, { apartman: apartmentName })
    }
  }, [state, apartmentName])

  const nights = getNights(checkIn, checkOut)
  const nightly = nightlyPriceFor(checkIn, pricePerNight, seasons)
  const totalPrice = nights * nightly.price
  const showSummary = nights > 0 && checkIn && checkOut && checkIn < checkOut

  // Build WhatsApp prefilled message for success state
  const successWhatsApp = useCallback(() => {
    const msg = t('whatsappMessage', {
      name: apartmentName,
      checkIn: formatLong(submitted.checkIn, locale),
      checkOut: formatLong(submitted.checkOut, locale),
      guests: submitted.guests,
    })
    return getWhatsAppUrl(msg)
  }, [submitted, apartmentName, locale, t])

  const isUnavailableError = !state.success && state.code === 'UNAVAILABLE'

  const err = state.errors || {}

  // --- Success state ---------------------------------------------------------
  if (state.success) {
    return (
      <div className="space-y-6" role="status" data-track-area="forma za upit">
        <div className="flex flex-col items-center text-center py-4 gap-3">
          <CheckCircle size={36} className="text-gold-deep" strokeWidth={1.5} />
          <h3 className="font-serif text-xl text-charcoal">{t('sentTitle')}</h3>
          <p className="text-taupe text-sm font-sans font-light leading-relaxed">
            {state.message}
          </p>
          <p className="text-taupe text-xs font-sans font-light">
            {t('replyPromise')}
          </p>
        </div>

        {/* WhatsApp CTA */}
        <div className="border-t border-champagne-dark pt-5">
          <a
            href={successWhatsApp()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full py-3 bg-[#25D366] text-charcoal text-xs font-sans tracking-widest uppercase transition-opacity hover:opacity-90"
          >
            <MessageCircle size={14} strokeWidth={2} />
            {t('confirmWhatsApp')}
          </a>
        </div>
      </div>
    )
  }

  // --- Form state ------------------------------------------------------------
  return (
    <div className="space-y-5" data-track-area="forma za upit">
      <form
        action={(formData) => {
          setSubmitted({ checkIn, checkOut, guests })
          // Which website or campaign brought the guest, so the hosts know what works.
          for (const [name, value] of Object.entries(currentVisit())) formData.set(name, value)
          formAction(formData)
        }}
        onFocus={markStarted}
        noValidate
        className="space-y-4"
      >
        <input type="hidden" name="apartmentId" value={apartmentId} />
        <input type="hidden" name="locale" value={locale} />

        {/* Unavailability error with contact buttons */}
        {isUnavailableError && (
          <div className="space-y-3" role="alert">
            <div className="flex items-start gap-2 p-3 border border-champagne-dark bg-champagne/30">
              <AlertCircle size={14} className="text-gold-deep mt-0.5 flex-shrink-0" />
              <p className="text-charcoal text-xs font-sans font-light leading-relaxed">
                {t('unavailable')}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={getWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 py-2.5 border border-champagne-dark text-taupe hover:border-gold hover:text-gold-deep transition-all duration-300 text-xs font-sans"
              >
                <MessageCircle size={13} strokeWidth={1.5} />
                WhatsApp
              </a>
              <a
                href={CONTACT.viberHref}
                className="flex items-center justify-center gap-1.5 py-2.5 border border-champagne-dark text-taupe hover:border-gold hover:text-gold-deep transition-all duration-300 text-xs font-sans"
              >
                <ViberIcon />
                Viber
              </a>
            </div>
          </div>
        )}

        {/* Generic global error (not unavailability) */}
        {state.message && !state.success && !isUnavailableError && !Object.keys(err).length && (
          <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-100" role="alert">
            <AlertCircle size={14} className="text-red-600 mt-0.5 flex-shrink-0" />
            <p className="text-red-700 text-xs font-sans font-light">{state.message}</p>
          </div>
        )}

        {/* Check In / Check Out */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="booking-check-in" className={labelClass}>
              {t('checkIn')}
            </label>
            <input
              id="booking-check-in"
              name="checkIn"
              type="date"
              required
              min={today}
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              className="input-luxury-box w-full text-xs"
            />
            {err.checkIn && (
              <p className="text-red-700 text-xs mt-1">{err.checkIn[0]}</p>
            )}
          </div>
          <div>
            <label htmlFor="booking-check-out" className={labelClass}>
              {t('checkOut')}
            </label>
            <input
              id="booking-check-out"
              name="checkOut"
              type="date"
              required
              min={checkIn || tomorrow}
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className="input-luxury-box w-full text-xs"
            />
            {err.checkOut && (
              <p className="text-red-700 text-xs mt-1">{err.checkOut[0]}</p>
            )}
          </div>
        </div>

        {/* Stay summary */}
        {showSummary && (
          <div className="bg-champagne/40 border border-champagne-dark px-4 py-3 space-y-1">
            <p className="text-xs font-sans tracking-widest uppercase text-taupe mb-2">
              {t('yourStay')}
            </p>
            <p className="font-serif text-charcoal text-sm">
              {formatShort(checkIn, locale)} &ndash; {formatShort(checkOut, locale)}
            </p>
            <div className="flex items-center justify-between">
              <span className="text-taupe text-xs font-sans font-light">
                {t('nightsTimesPrice', { count: nights, price: formatPrice(nightly.price, locale) })}
                {nightly.label ? ` (${nightly.label})` : ''}
              </span>
              <span className="font-serif text-charcoal text-sm">
                {formatPrice(totalPrice, locale)}
              </span>
            </div>
            <p className="text-taupe text-[11px] font-sans font-light pt-1">
              {t('finalPrice')}
            </p>
          </div>
        )}

        {/* Guests */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="booking-guests" className="block text-xs font-sans tracking-widest uppercase text-taupe">
              {t('guests')}
            </label>
            <span className="text-xs font-sans font-light text-taupe">
              {t('upToGuests', { count: maxGuests })}
            </span>
          </div>
          <select
            id="booking-guests"
            name="guests"
            className="input-luxury-box w-full"
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
          >
            {Array.from({ length: maxGuests }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {t('guestOption', { count: n })}
              </option>
            ))}
          </select>
          {err.guests && (
            <p className="text-red-700 text-xs mt-1">{err.guests[0]}</p>
          )}
          {/* Master bedroom unlock: shown when apt has >6 capacity and guest selects >6 */}
          {maxGuests > 6 && guests > 6 && (
            <div className="mt-2 flex items-center gap-2 px-3 py-2" style={{ background: '#F8F5EF', border: '1px solid #E8E0D2' }}>
              <span className="text-xs text-gold-deep" aria-hidden="true">&#9733;</span>
              <p className="text-xs font-sans font-light text-charcoal">
                {t('masterBedroom')}
                <span className="ms-1 font-light text-taupe">{t('masterBedroomNote')}</span>
              </p>
            </div>
          )}
        </div>

        <div className="h-px bg-champagne-dark" />

        {/* Full Name */}
        <div>
          <label htmlFor="booking-name" className={labelClass}>
            {t('fullName')}
          </label>
          <input
            id="booking-name"
            name="name"
            value={contact.name}
            onChange={setField('name')}
            type="text"
            required
            autoComplete="name"
            placeholder={t('namePlaceholder')}
            className="input-luxury-box w-full"
          />
          {err.name && (
            <p className="text-red-700 text-xs mt-1">{err.name[0]}</p>
          )}
        </div>

        {/* Email */}
        <div>
          <label htmlFor="booking-email" className={labelClass}>
            {t('email')}
          </label>
          <input
            id="booking-email"
            name="email"
            value={contact.email}
            onChange={setField('email')}
            type="email"
            required
            autoComplete="email"
            placeholder={t('emailPlaceholder')}
            className="input-luxury-box w-full"
          />
          {err.email && (
            <p className="text-red-700 text-xs mt-1">{err.email[0]}</p>
          )}
        </div>

        {/* Phone */}
        <div>
          <label htmlFor="booking-phone" className={labelClass}>
            {t('phone')} <span className="normal-case tracking-normal text-taupe">{t('phoneHint')}</span>
          </label>
          <input
            id="booking-phone"
            name="phone"
            value={contact.phone}
            onChange={setField('phone')}
            type="tel"
            required
            autoComplete="tel"
            placeholder={t('phonePlaceholder')}
            className="input-luxury-box w-full"
          />
          {err.phone && (
            <p className="text-red-700 text-xs mt-1">{err.phone[0]}</p>
          )}
        </div>

        {/* Message */}
        <div>
          <label htmlFor="booking-message" className={labelClass}>
            {t('message')}{' '}
            <span className="normal-case tracking-normal text-taupe">{t('optional')}</span>
          </label>
          <textarea
            id="booking-message"
            name="message"
            value={contact.message}
            onChange={setField('message')}
            rows={3}
            placeholder={t('messagePlaceholder')}
            className="input-luxury-box w-full resize-none"
          />
        </div>

        {/* Submit CTA */}
        <button
          type="submit"
          disabled={isPending}
          className="w-full flex items-center justify-center gap-2 bg-gold text-charcoal hover:bg-gold-light text-xs font-sans font-medium tracking-widest uppercase disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-300"
          style={{ padding: '14px 24px', boxShadow: '0 2px 8px rgba(200, 164, 92, 0.35)' }}
        >
          {isPending ? (
            <>
              <Loader2 size={13} className="animate-spin" />
              {t('sending')}
            </>
          ) : (
            t('submit')
          )}
        </button>

        {/* Trust and privacy */}
        <p className="text-center text-xs font-sans font-light text-taupe">
          {t('noPayment')}
        </p>
        <p className="text-center text-[11px] font-sans font-light text-taupe leading-relaxed">
          {t('privacyNote')}{' '}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-gold-deep">
            {t('privacyLink')}
          </Link>
        </p>
      </form>

      {/* Contact shortcuts */}
      <div className="pt-2 border-t border-champagne-dark">
        <p className="text-xs font-sans tracking-widest uppercase text-taupe text-center mb-3">
          {t('orContact')}
        </p>
        <div className="grid grid-cols-3 gap-2">
          <a
            href={getWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 py-3 border border-champagne-dark hover:border-gold hover:text-gold-deep transition-all duration-300 text-taupe"
            title="WhatsApp"
          >
            <MessageCircle size={16} strokeWidth={1.5} />
            <span className="text-xs font-sans font-light">WhatsApp</span>
          </a>
          <a
            href={CONTACT.viberHref}
            className="flex flex-col items-center gap-1.5 py-3 border border-champagne-dark hover:border-gold hover:text-gold-deep transition-all duration-300 text-taupe"
            title="Viber"
          >
            <ViberIcon />
            <span className="text-xs font-sans font-light">Viber</span>
          </a>
          <a
            href={CONTACT.phoneHref}
            className="flex flex-col items-center gap-1.5 py-3 border border-champagne-dark hover:border-gold hover:text-gold-deep transition-all duration-300 text-taupe"
            title={t('callUs')}
          >
            <Phone size={16} strokeWidth={1.5} />
            <span className="text-xs font-sans font-light">{t('call')}</span>
          </a>
        </div>
      </div>
    </div>
  )
}
