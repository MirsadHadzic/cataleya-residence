// app/sitemap.ts -> /sitemap.xml
// Every page in every language, each listing its translations (hreflang) for search engines.
import type { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'
import { SITE_URL } from '@/lib/site'
import { languageAlternates, localePath, routing } from '@/i18n/routing'

export const revalidate = 3600

type Entry = MetadataRoute.Sitemap[number]

function entries(path: string, extra: Omit<Entry, 'url' | 'alternates'>): Entry[] {
  const languages = Object.fromEntries(
    Object.entries(languageAlternates(path))
      .filter(([lang]) => lang !== 'x-default')
      .map(([lang, href]) => [lang, `${SITE_URL}${href}`])
  )
  return routing.locales.map((locale) => ({
    url: `${SITE_URL}${localePath(locale, path)}`,
    alternates: { languages },
    ...extra,
  }))
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const apartments = await prisma.apartment.findMany({
    where: { active: true },
    select: { slug: true, updatedAt: true },
    orderBy: { name: 'asc' },
  })

  return [
    ...entries('/', { changeFrequency: 'weekly', priority: 1 }),
    ...entries('/apartments', { changeFrequency: 'weekly', priority: 0.9 }),
    ...apartments.flatMap((apt) =>
      entries(`/apartments/${apt.slug}`, { lastModified: apt.updatedAt, changeFrequency: 'weekly', priority: 0.8 })
    ),
    ...entries('/privacy', { changeFrequency: 'yearly', priority: 0.2 }),
    ...entries('/terms', { changeFrequency: 'yearly', priority: 0.2 }),
  ]
}
