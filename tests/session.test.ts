import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { canOpen, getSessionSecret, readSession, signToken } from '@/lib/session'

const soon = Date.now() + 60_000
const session = (values: object) => signToken({ user: 'x', expires: soon, ...values }, getSessionSecret()!)

beforeEach(() => {
  delete process.env.SESSION_SECRET
  process.env.ADMIN_PASSWORD = 'owner-password'
})

test('a session gives its role back, and nothing when it is old or false', async () => {
  assert.equal(await readSession(await session({ role: 'ADMIN' })), 'ADMIN')
  assert.equal(await readSession(await session({ role: 'ENTRY' })), 'ENTRY')
  assert.equal(await readSession(await session({})), 'ADMIN', 'sessions from before the second login')
  assert.equal(await readSession(await session({ role: 'ADMIN', expires: Date.now() - 1 })), null)
  assert.equal(await readSession(await signToken({ role: 'ADMIN', expires: soon }, 'another secret')), null)
  assert.equal(await readSession('a.b'), null)
  assert.equal(await readSession(undefined), null)
})

test('a session can never say by itself that it is the partner', async () => {
  assert.equal(await readSession(await session({ role: 'PARTNER' })), 'ADMIN')
})

test('the entry login opens only the daily record and reservations', () => {
  assert.deepEqual(['/admin', '/admin/bookings/new', '/admin/nights'].map((path) => canOpen('ENTRY', path)), [true, true, true])
  assert.deepEqual(['/admin/settlement', '/admin/analytics', '/admin/settings', '/admin/export', '/admin/bookingsx'].map((path) => canOpen('ENTRY', path)), [false, false, false, false, false])
  assert.ok(canOpen('ADMIN', '/admin/analytics'))
})
