// app/[locale]/(public)/privacy/page.tsx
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
    title: t('privacyTitle'),
    description: t('privacyDescription'),
    alternates: { canonical: localePath(locale, '/privacy'), languages: languageAlternates('/privacy') },
  }
}

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('legal')
  const format = await getFormatter()
  const updated = t('updated', { date: format.dateTime(new Date(2026, 11, 31), { dateStyle: 'long' }) })
  return (
    <LegalPage eyebrow={t('eyebrow')} title={t('privacyTitle')} updated={updated} notice={locale === 'en' ? undefined : t('englishOnly')}>
      <LegalSection title="Who we are">
        <p>
          Cataleya Residence rents apartments at {ADDRESS.street}, {ADDRESS.postalCode} {ADDRESS.locality},{' '}
          {ADDRESS.city}, {ADDRESS.country}. We are responsible for the personal data described here.
        </p>
        <p>
          Contact: <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>,{' '}
          <a href={CONTACT.phoneHref}>{CONTACT.phoneDisplay}</a>.
        </p>
        <p>
          We process personal data in line with the Law on Personal Data Protection of Bosnia and
          Herzegovina and, where it applies, the EU General Data Protection Regulation (GDPR).
        </p>
      </LegalSection>

      <LegalSection title="What we collect">
        <ul>
          <li>
            <strong>Booking requests:</strong> your name, email address, phone number, travel dates,
            number of guests and your message. With the request we also save the language of the page
            and what brought you here: the name of the website (for example google.com), the first page
            you opened and the campaign named in the link, if there was one.
          </li>
          <li>
            <strong>Bookings made on other websites,</strong> such as Booking.com or Airbnb: your travel
            dates and the details that website gives us about your booking.
          </li>
          <li>Messages you send us by email, phone, WhatsApp or Viber.</li>
          <li>
            Basic technical data when you visit the website, such as your IP address, browser type and
            the pages you open (server logs and visit statistics).
          </li>
          <li>
            Anonymous visit statistics: which pages are opened, which website or app brought you here
            (for example Google or Instagram), your device type and country, and whether you tapped a
            call, WhatsApp, Viber, e-mail or map button or sent a booking request. These statistics use
            no cookies and contain nothing that identifies you: not your name, e-mail, phone number or
            IP address.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Why we use it">
        <ul>
          <li>To answer your request, confirm your booking and keep in touch about your stay.</li>
          <li>
            To meet legal obligations, for example registering guests with the competent authorities
            and keeping payment records.
          </li>
          <li>To keep the website secure and to understand, in aggregate, how it is used.</li>
        </ul>
        <p>We do not sell your data and we do not send you promotional messages without your consent.</p>
      </LegalSection>

      <LegalSection title="Who processes data for us">
        <ul>
          <li>Vercel – website hosting and anonymous performance measurement.</li>
          <li>Our database hosting provider – storage of booking requests and bookings.</li>
          <li>Resend – delivery of booking emails.</li>
          <li>
            Booking platforms (such as Booking.com and Airbnb) – we tell them only which dates are taken,
            never who the guest is.
          </li>
          <li>Metricool – website visit statistics.</li>
          <li>Umami – anonymous visit statistics without cookies.</li>
          <li>
            OpenStreetMap – the map in the &ldquo;Getting here&rdquo; section is loaded from
            OpenStreetMap&apos;s servers, which receive your IP address when it loads.
          </li>
          <li>
            Google – the fonts on this website are loaded from Google, which receives your IP address
            when they load. Links to Google Maps open Google&apos;s own website.
          </li>
          <li>WhatsApp and Viber – if you contact us there, they process your messages under their own terms.</li>
        </ul>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <p>
          We keep booking requests and booking records only as long as we need them for your request
          and stay, and as long as the law requires for accounting and guest registration. After that
          we delete them.
        </p>
      </LegalSection>

      <LegalSection title="Your rights">
        <p>
          You can ask us for access to your data, correction, deletion, restriction or transfer, and
          you can object to processing. Write to <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>.
        </p>
        <p>
          You can also complain to the Personal Data Protection Agency of Bosnia and Herzegovina or,
          if you live in the European Union, to the data protection authority in your country.
        </p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          We do not use advertising cookies. The visit statistics (Metricool) and the embedded Google
          map may use cookies or similar technologies set by those providers.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>We may update this policy. The date at the top shows the current version.</p>
      </LegalSection>
    </LegalPage>
  )
}
