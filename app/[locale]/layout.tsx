// app/[locale]/layout.tsx
// Root layout of the public site, one per language (html lang and text direction).
import type { Metadata } from 'next'
import Script from 'next/script'
import { notFound } from 'next/navigation'
import { NextIntlClientProvider, hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { Analytics } from '@/components/analytics/Analytics'
import { VisitSource } from '@/components/analytics/VisitSource'
import { OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site'
import { OG_LOCALES, RTL_LOCALES, routing, type Locale } from '@/i18n/routing'
import '../globals.css'

const LATIN_FONTS =
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400&family=Jost:wght@300..600&display=swap'
// Arabic pages also load Arabic typefaces; the Latin fonts have no Arabic letters.
const ARABIC_FONTS =
  'https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;500;600&family=IBM+Plex+Sans+Arabic:wght@300;400;500&display=swap'

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  const title = t('defaultTitle')
  const description = t('defaultDescription')

  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s | ${SITE_NAME}` },
    description,
    verification: { google: 'lMT31cZK1F0MDUxNRymcDWXwSCQ8ssv7IsvIi1fImyw' },
    icons: { icon: '/favicon.png', shortcut: '/favicon.png', apple: '/favicon.png' },
    openGraph: {
      type: 'website',
      locale: OG_LOCALES[locale as Locale] ?? 'en_US',
      siteName: SITE_NAME,
      title,
      description,
      images: [OG_IMAGE],
    },
    twitter: { card: 'summary_large_image', title, description, images: [OG_IMAGE.url] },
  }
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)
  const rtl = RTL_LOCALES.includes(locale)

  return (
    <html lang={locale} dir={rtl ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href={LATIN_FONTS} rel="stylesheet" />
        {rtl && <link href={ARABIC_FONTS} rel="stylesheet" />}
      </head>

      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>

        <Script
          id="metricool-tracker"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                function loadScript(callback) {
                  var head = document.getElementsByTagName('head')[0];
                  var script = document.createElement('script');
                  script.type = 'text/javascript';
                  script.src = 'https://tracker.metricool.com/resources/be.js';
                  script.onload = callback;
                  script.onreadystatechange = callback;
                  head.appendChild(script);
                }

                loadScript(function() {
                  if (window.beTracker) {
                    window.beTracker.t({
                      hash: '4f19648551f0c7dfa5855241dd388112'
                    });
                  }
                });
              })();
            `,
          }}
        />

        <VisitSource />
        <SpeedInsights />
        {/* Umami visit statistics (no cookies), counted only on the live domain */}
        <Analytics />
      </body>
    </html>
  )
}
