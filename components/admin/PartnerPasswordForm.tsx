// components/admin/PartnerPasswordForm.tsx
// First visit of the settlement page: choosing its password.
'use client'

import { useActionState } from 'react'
import { choosePartnerPassword } from '@/actions/auth'

export function PartnerPasswordForm({ user, minLength }: { user: string; minLength: number }) {
  const [state, action, pending] = useActionState(choosePartnerPassword, { success: false, message: '' })
  return (
    <form action={action}>
      <input type="hidden" name="username" autoComplete="username" value={user} />
      <div className="fields">
        <label>Nova lozinka<input className="in" type="password" name="password" required minLength={minLength} autoComplete="new-password" /></label>
        <label>Ista lozinka još jednom<input className="in" type="password" name="again" required minLength={minLength} autoComplete="new-password" /></label>
      </div>
      {state.message && <p className="err" role="alert">{state.message}</p>}
      <button className="btn main" disabled={pending}>{pending ? 'Čuvam...' : 'Sačuvaj lozinku'}</button>
    </form>
  )
}
