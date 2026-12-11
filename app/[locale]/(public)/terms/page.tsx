// app/[locale]/(public)/terms/page.tsx
import { Metadata } from 'next'
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server'
import { LegalPage, LegalSection } from '@/components/legal/LegalPage'
import { languageAlternates, localePath } from '@/i18n/routing'
import { ADDRESS, CONTACT } from '@/lib/site'

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'legal' })
  return {
    title: t('termsTitle'),
    description: t('termsDescription'),
    alternates: { canonical: localePath(locale, '/terms'), languages: languageAlternates('/terms') },
  }
}

export default async function TermsPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('legal')
  const format = await getFormatter()
  const updated = t('updated', { date: format.dateTime(new Date(2026, 11, 11), { dateStyle: 'long' }) })
  return (
    <LegalPage eyebrow={t('eyebrow')} title={t('termsTitle')} updated={updated} notice={locale === 'en' ? undefined : t('englishOnly')}>
      <LegalSection title="Booking requests">
        <p>
          Sending the form on this website is a booking request, not a confirmed booking. We reply by
          email or WhatsApp to confirm availability, the total price and the payment terms. Your
          booking is confirmed only when you receive our written confirmation.
        </p>
      </LegalSection>

      <LegalSection title="Prices">
        <p>
          Prices are shown per night in euros (EUR). Seasonal prices may apply. The total for your
          dates, including any taxes or extras, is stated in our confirmation.
        </p>
      </LegalSection>

      <LegalSection title="Payment">
        <p>
          No payment is taken on this website. How and when to pay is stated in your booking
          confirmation.
        </p>
      </LegalSection>

      <LegalSection title="Changes and cancellation">
        <p>
          The conditions for changing or cancelling a booking are stated in your booking
          confirmation. If your plans change, please let us know as early as possible.
        </p>
      </LegalSection>

      <LegalSection title="Your stay">
        <ul>
          <li>Check-in and check-out times are agreed when your booking is confirmed.</li>
          <li>The number of guests may not exceed the maximum stated for the apartment.</li>
          <li>
            Please follow the house rules you receive at check-in and treat the apartment with care.
            Guests are responsible for damage they cause.
          </li>
          <li>
            Where the law requires it, we register guests with the competent authorities, so please
            have a valid ID or passport with you at check-in.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Contact">
        <p>
          Cataleya Residence, {ADDRESS.street}, {ADDRESS.postalCode} {ADDRESS.locality}, {ADDRESS.city},{' '}
          {ADDRESS.country}. Email <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>, phone{' '}
          <a href={CONTACT.phoneHref}>{CONTACT.phoneDisplay}</a>.
        </p>
        <p>These terms are governed by the laws of Bosnia and Herzegovina.</p>
      </LegalSection>
    </LegalPage>
  )
}
