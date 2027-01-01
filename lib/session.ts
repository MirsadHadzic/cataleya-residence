// lib/session.ts
// Signed sessions of the admin. Also used by middleware.ts, so nothing here reads the database.

const encoder = new TextEncoder()

function stringToHex(str: string): string {
  return Array.from(encoder.encode(str))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function hexToString(hex: string): string {
  const matches = hex.match(/.{1,2}/g)
  if (!matches) return ''
  const bytes = new Uint8Array(matches.map((byte) => parseInt(byte, 16)))
  return new TextDecoder().decode(bytes)
}

async function getCryptoKey(secret: string): Promise<CryptoKey> {
  return await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  )
}

// SESSION_SECRET is optional; without it, sessions are signed with the admin password.
// Never fall back to a constant in the repo — anyone could forge an admin cookie with it.
export function getSessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET
  if (secret && secret.length >= 16) return secret
  const password = process.env.ADMIN_PASSWORD
  return password ? `cataleya-admin-session:${password}` : null
}

export async function signToken(payload: object, secret: string): Promise<string> {
  const payloadStr = JSON.stringify(payload)
  const payloadHex = stringToHex(payloadStr)
  const key = await getCryptoKey(secret)
  const signatureBuffer = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(payloadHex)
  )
  const signatureHex = Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return `${payloadHex}.${signatureHex}`
}

export async function verifyToken(token: string, secret: string): Promise<any | null> {
  try {
    const parts = token.split('.')
    if (parts.length !== 2) return null
    const [payloadHex, signatureHex] = parts
    if (!payloadHex || !signatureHex) return null

    const key = await getCryptoKey(secret)
    const matches = signatureHex.match(/.{1,2}/g)
    if (!matches) return null
    const signatureBytes = new Uint8Array(matches.map((byte) => parseInt(byte, 16)))

    const verified = await crypto.subtle.verify(
      'HMAC',
      key,
      signatureBytes,
      encoder.encode(payloadHex)
    )

    if (!verified) return null

    const payloadStr = hexToString(payloadHex)
    return JSON.parse(payloadStr)
  } catch (error) {
    return null
  }
}

/** The owner, and an optional login that has only the daily record and reservations. */
export type SessionRole = 'ADMIN' | 'ENTRY'

/** Pages that the entry login can open; everything else belongs to the owner. */
export function canOpen(role: SessionRole, pathname: string): boolean {
  return role !== 'ENTRY' || pathname === '/admin' || /^\/admin\/(bookings|nights)(\/|$)/.test(pathname)
}

/** Role of a session, or null when it is not valid any more. */
export async function readSession(token: string | undefined): Promise<SessionRole | null> {
  const secret = getSessionSecret()
  const session = token && secret ? await verifyToken(token, secret) : null
  if (!session?.expires || session.expires <= Date.now()) return null
  // Sessions from before the second login existed belong to the owner.
  return session.role === 'ENTRY' ? 'ENTRY' : 'ADMIN'
}
