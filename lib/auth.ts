// lib/auth.ts
// Who is signed in and what they may do.
import { cookies } from 'next/headers'
import { readPartnerPass } from '@/lib/partnerAccess'
import { readSession, type SessionRole } from '@/lib/session'

/** PARTNER: the owner's pages and also the settlement (commissions and the agreed percentage). */
export type AdminRole = 'PARTNER' | SessionRole

/** What the owner can do: prices, apartments, settings, platforms, analytics, deleting. */
export const isOwner = (role: AdminRole | null) => role === 'ADMIN' || role === 'PARTNER'

/** Role of the signed-in person, or null on the login page. */
export async function getRole(): Promise<AdminRole | null> {
  const jar = await cookies()
  const role = await readSession(jar.get('admin_session')?.value)
  return role === 'ADMIN' && (await readPartnerPass(jar.get('admin_settlement')?.value)) ? 'PARTNER' : role
}

/** Any signed-in person. */
export async function verifyStaffSession(): Promise<{ role: AdminRole }> {
  const role = await getRole()
  if (!role) throw new Error('Unauthorized: No valid session')
  return { role }
}

export async function verifyAdminSession(): Promise<{ role: AdminRole }> {
  const session = await verifyStaffSession()
  if (!isOwner(session.role)) throw new Error('Unauthorized: Only the owner can do this')
  return session
}

/** Commissions and the agreed percentage. */
export async function verifyPartnerSession(): Promise<{ role: AdminRole }> {
  const session = await verifyStaffSession()
  if (session.role !== 'PARTNER') throw new Error('Unauthorized: Only the partner can do this')
  return session
}
