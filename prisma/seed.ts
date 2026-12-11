// prisma/seed.ts
// Fills an EMPTY development database with the three apartments as they are on the live site.
// It deletes all bookings, inquiries and apartments first, so it refuses to run against
// a production database unless SEED_ALLOW_RESET=1 is set on purpose.
import { PrismaClient } from '@prisma/client'
import content from './apartment-content.json'

const prisma = new PrismaClient()

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.SEED_ALLOW_RESET !== '1') {
    throw new Error('Refusing to seed: this would delete all bookings. Set SEED_ALLOW_RESET=1 if you really mean it.')
  }

  console.log('Seeding database...')

  await prisma.bookingInquiry.deleteMany()
  await prisma.booking.deleteMany()
  await prisma.blockedDate.deleteMany()
  await prisma.seasonPrice.deleteMany()
  await prisma.apartment.deleteMany()

  for (const apartment of content.apartments) {
    await prisma.apartment.create({
      data: { ...apartment, active: true },
    })
  }

  const count = await prisma.apartment.count()
  console.log('Done. ' + count + ' apartments created.')
}

main()
  .catch((e) => {
    console.error('Seed error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
