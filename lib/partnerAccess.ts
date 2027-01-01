// lib/partnerAccess.ts
// The settlement page has a password of its own. It is chosen once, on that page, by the first
// person who opens it with the owner's login; from then on only user "obracun" with that password
// gets in, and nobody else has the page in the menu. To choose a new one, delete the row of the
// table partner_access.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getSessionSecret, signToken, verifyToken } from '@/lib/session'

export const PARTNER_USER = 'obracun'
export const MIN_PASSWORD = 10

const derive = promisify(scrypt) as (password: string, salt: string, length: number) => Promise<Buffer>

async function readHash(): Promise<string | null> {
  return (await prisma.partnerAccess.findUnique({ where: { id: 'main' } }))?.passwordHash ?? null
}

/** true also when the database cannot answer: then nobody may choose a password. */
export async function partnerPasswordIsSet(): Promise<boolean> {
  try {
    return (await readHash()) !== null
  } catch (error) {
    console.error('[settlement]', error)
    return true
  }
}

/** Only the first one is saved. false: somebody has already chosen it. */
export async function setPartnerPassword(password: string): Promise<boolean> {
  const salt = randomBytes(16).toString('hex')
  const passwordHash = `${salt}:${(await derive(password, salt, 32)).toString('hex')}`
  try {
    await prisma.partnerAccess.create({ data: { id: 'main', passwordHash } })
    return true
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return false
    throw error
  }
}

export async function checkPartnerPassword(password: string): Promise<boolean> {
  const [salt, hash] = (await readHash())?.split(':') ?? []
  return Boolean(hash) && timingSafeEqual(await derive(password, salt, 32), Buffer.from(hash, 'hex'))
}

/** Signed with the saved password too, so the owner's password is not enough to make one. */
const passSecret = (hash: string) => `cataleya-settlement:${hash}:${getSessionSecret()}`

export async function createPartnerPass(expires: number): Promise<string> {
  const hash = await readHash()
  if (!hash || !getSessionSecret()) throw new Error('The password of the settlement is not set')
  return signToken({ settlement: true, expires }, passSecret(hash))
}

export async function readPartnerPass(pass: string | undefined): Promise<boolean> {
  if (!pass || !getSessionSecret()) return false
  try {
    const hash = await readHash()
    const session = hash && (await verifyToken(pass, passSecret(hash)))
    return Boolean(session && session.settlement && session.expires > Date.now())
  } catch (error) {
    console.error('[settlement]', error)
    return false
  }
}
