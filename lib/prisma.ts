// lib/prisma.ts
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    // On Vercel every server has one connection, so a change may have to wait for another one.
    transactionOptions: { maxWait: 10_000, timeout: 20_000 },
  })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}