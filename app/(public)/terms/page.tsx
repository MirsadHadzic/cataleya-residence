// app/(public)/terms/page.tsx
import { Metadata } from 'next'
import { LegalPage, LegalSection } from '@/components/legal/LegalPage'
import { ADDRESS, CONTACT } from '@/lib/site'

export const metadata: Metadata = {
  title: 'Booking Terms',
  description: 'How booking requests, prices, payment and cancellations work at Cataleya Residence.',
  alternates: { canonical: '/terms' },
}

export default function TermsPage() {
  return (
    <LegalPage eyebrow="Legal" title="Booking Terms" updated="11 December 2026">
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
