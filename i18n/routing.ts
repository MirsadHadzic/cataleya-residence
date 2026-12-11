// i18n/routing.ts
// Languages of the public site. English keeps the existing URLs (no prefix);
// the others live under /bs, /de, /tr and /ar.
import { defineRouting } from 'next-intl/routing'

export const routing = defineRouting({
  locales: ['en', 'bs', 'de', 'tr', 'ar'],
  defaultLocale: 'en',
  localePrefix: 'as-needed',
})

export type Locale = (typeof routing.locales)[number]

/** Names shown in the language switcher, each in its own language. */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  bs: 'Bosanski',
  de: 'Deutsch',
  tr: 'Türkçe',
  ar: 'العربية',
}

export const RTL_LOCALES: Locale[] = ['ar']

/** Open Graph locale codes. */
export const OG_LOCALES: Record<Locale, string> = {
  en: 'en_US',
  bs: 'bs_BA',
  de: 'de_DE',
  tr: 'tr_TR',
  ar: 'ar_AR',
}

/** Path of a page in a given language, e.g. localePath('de', '/apartments') -> '/de/apartments'. */
export function localePath(locale: string, path: string): string {
  const clean = path === '/' ? '' : path
  return locale === routing.defaultLocale ? clean || '/' : `/${locale}${clean}`
}

/** hreflang alternates for a page, for metadata and the sitemap. */
export function languageAlternates(path: string): Record<string, string> {
  const languages: Record<string, string> = {}
  for (const locale of routing.locales) languages[locale] = localePath(locale, path)
  languages['x-default'] = localePath(routing.defaultLocale, path)
  return languages
}
