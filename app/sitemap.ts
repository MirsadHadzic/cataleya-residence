// app/sitemap.ts -> /sitemap.xml
import type { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'
import { SITE_URL } from '@/lib/site'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const apartments = await prisma.apartment.findMany({
    where: { active: true },
    select: { slug: true, updatedAt: true },
    orderBy: { name: 'asc' },
  })

  return [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/apartments`, changeFrequency: 'weekly', priority: 0.9 },
    ...apartments.map((apt) => ({
      url: `${SITE_URL}/apartments/${apt.slug}`,
      lastModified: apt.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${SITE_URL}/terms`, changeFrequency: 'yearly', priority: 0.2 },
  ]
}
