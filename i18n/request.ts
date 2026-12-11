// i18n/request.ts
// Loads the messages for the requested language. English is merged underneath,
// so a text that is not translated yet shows in English instead of breaking the page.
import { getRequestConfig } from 'next-intl/server'
import { hasLocale } from 'next-intl'
import { routing } from './routing'
import en from '../messages/en.json'

type Messages = { [key: string]: string | Messages }

function merge(base: Messages, override: Messages): Messages {
  const out: Messages = { ...base }
  for (const [key, value] of Object.entries(override)) {
    const current = out[key]
    out[key] =
      typeof value === 'object' && value !== null && typeof current === 'object' && current !== null
        ? merge(current, value)
        : value
  }
  return out
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale
  const messages =
    locale === 'en'
      ? en
      : merge(en as Messages, (await import(`../messages/${locale}.json`)).default as Messages)
  return { locale, messages }
})
