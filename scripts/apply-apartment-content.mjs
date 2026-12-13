// scripts/apply-apartment-content.mjs
// One-time content update for the live database, run before `next build` on Vercel.
//
// It writes the checked apartment texts and facts from prisma/apartment-content.json
// (texts, guests, size, bedrooms, bathrooms, amenities, photos) into the database,
// but only for apartments that still have the old template text, so it runs once and
// never overwrites later edits made in the admin. Prices, names and slugs are never touched.
//
// Runs automatically only on production builds (VERCEL_ENV=production). To run it by hand:
//   APPLY_CONTENT=1 DATABASE_URL=... node scripts/apply-apartment-content.mjs
// It never fails the build: any problem is logged and the build continues.
import fs from 'node:fs'
import prismaClientPackage from '@prisma/client'

const { PrismaClient } = prismaClientPackage

// Beginnings of the old texts that were copied from a template and described the wrong apartment.
const OLD_TEXT = {
  'president-suite': ['Cataleya 1 at Cataleya Residence offers a spacious one-bedroom apartment designed for comfortable city stays'],
  'maison-noire': ['Cataleya 3 is not an apartment, it is an experience'],
  'lumiere-apartment': ['Cataleya 2 is known for the extraordinary quality of light'],
}

const shouldRun = process.env.VERCEL_ENV === 'production' || process.env.APPLY_CONTENT === '1'

async function main() {
  if (!shouldRun) {
    console.log('[content] Skipped (not a production build).')
    return
  }
  if (!process.env.DATABASE_URL) {
    console.log('[content] Skipped: DATABASE_URL is not set.')
    return
  }

  const content = JSON.parse(fs.readFileSync(new URL('../prisma/apartment-content.json', import.meta.url), 'utf8'))
  const prisma = new PrismaClient()
  try {
    for (const item of content.apartments) {
      const current = await prisma.apartment.findUnique({
        where: { slug: item.slug },
        select: { id: true, description: true, longDescription: true },
      })
      if (!current) {
        console.log(`[content] ${item.slug}: not in the database, skipped.`)
        continue
      }
      const texts = [current.description ?? '', current.longDescription ?? '']
      const isOld = (OLD_TEXT[item.slug] ?? []).some((start) => texts.some((t) => t.trim().startsWith(start)))
      if (!isOld) {
        console.log(`[content] ${item.slug}: already updated or edited in the admin, left as it is.`)
        continue
      }
      await prisma.apartment.update({
        where: { id: current.id },
        data: {
          tagline: item.tagline,
          description: item.description,
          longDescription: item.longDescription,
          maxGuests: item.maxGuests,
          bedrooms: item.bedrooms,
          bathrooms: item.bathrooms,
          size: item.size,
          amenities: item.amenities,
          images: item.images,
        },
      })
      console.log(`[content] ${item.slug}: updated to the checked texts and facts.`)
    }
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((error) => {
  console.error('[content] Could not apply apartment content; the build continues.', error)
})
