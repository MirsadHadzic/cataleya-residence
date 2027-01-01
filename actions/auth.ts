// actions/auth.ts
'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { verifyAdminSession } from '@/lib/auth'
import { MIN_PASSWORD, PARTNER_USER, checkPartnerPassword, createPartnerPass, setPartnerPassword } from '@/lib/partnerAccess'
import { getSessionSecret, signToken, type SessionRole } from '@/lib/session'

export type LoginState = {
  success: boolean
  message: string
  errors?: Record<string, string[]>
}

const WEEK = 7 * 24 * 60 * 60 // seconds
const COOKIE = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: WEEK,
} as const

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get('username') ?? '').trim()
  const password = String(formData.get('password') ?? '')

  if (!password) {
    return { success: false, message: 'Lozinka je obavezna.' }
  }

  const expectedUsername = process.env.ADMIN_USERNAME || 'admin'
  const expectedPassword = process.env.ADMIN_PASSWORD
  const secret = getSessionSecret()

  if (!expectedPassword || !secret) {
    return {
      success: false,
      message: 'Greška u konfiguraciji servera: ADMIN_PASSWORD nije postavljen.',
    }
  }

  // Optional second login, only for the daily record: user "unos" with ENTRY_PASSWORD.
  const entryPassword = process.env.ENTRY_PASSWORD
  const isOwner = username === expectedUsername && password === expectedPassword
  const isEntry = Boolean(entryPassword) && username === 'unos' && password === entryPassword
  // The owner's pages and the settlement, see lib/partnerAccess.ts.
  const isPartner = !isOwner && username.toLowerCase() === PARTNER_USER && (await checkPartnerPassword(password))
  if (!isOwner && !isEntry && !isPartner) {
    return { success: false, message: 'Neispravno korisničko ime ili lozinka.' }
  }

  const expires = Date.now() + WEEK * 1000
  const role: SessionRole = isEntry ? 'ENTRY' : 'ADMIN'
  const cookieStore = await cookies()
  cookieStore.set('admin_session', await signToken({ user: username, role, expires }, secret), COOKIE)
  // On a shared device the next person must not keep the settlement open.
  if (isPartner) cookieStore.set('admin_settlement', await createPartnerPass(expires), COOKIE)
  else cookieStore.delete('admin_settlement')

  return { success: true, message: 'Uspješna prijava.' }
}

/** Chosen once, on the settlement page. After that the page opens only with this password. */
export async function choosePartnerPassword(_prev: LoginState, formData: FormData): Promise<LoginState> {
  await verifyAdminSession()
  const [password, again] = ['password', 'again'].map((name) => String(formData.get(name) ?? ''))
  if (password.length < MIN_PASSWORD) return { success: false, message: `Lozinka mora imati bar ${MIN_PASSWORD} znakova.` }
  if (password === process.env.ADMIN_PASSWORD) return { success: false, message: 'Izaberite drugu lozinku, ne onu za admin.' }
  if (password !== again) return { success: false, message: 'Lozinke nisu iste. Upišite ih ponovo.' }
  if (!(await setPartnerPassword(password))) return { success: false, message: 'Lozinka je već izabrana.' }
  ;(await cookies()).set('admin_settlement', await createPartnerPass(Date.now() + WEEK * 1000), COOKIE)
  redirect('/admin/settlement')
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete('admin_session')
  cookieStore.delete('admin_settlement')
}
