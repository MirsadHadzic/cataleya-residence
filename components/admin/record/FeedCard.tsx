// components/admin/record/FeedCard.tsx
// Two links between an apartment and a platform: theirs to read, and ours for them.
'use client'

import { useState } from 'react'
import { connectPlatform, refreshCalendars, savePlatformLink } from '@/actions/channels'
import { useSave, useToast } from './Toast'

export function RefreshButton() {
  const { save, pending } = useSave()
  return <button type="button" className="btn" disabled={pending} onClick={() => save(() => refreshCalendars())}>{pending ? 'Čitam...' : 'Osvježi sada'}</button>
}

export function AddPlatform({ apartmentId, platforms }: { apartmentId: string; platforms: { key: string; label: string }[] }) {
  const { save, pending } = useSave()
  if (platforms.length === 0) return null
  return (
    <select aria-label="Dodaj platformu" value="" disabled={pending} onChange={(event) => event.target.value && save(() => connectPlatform(apartmentId, event.target.value))}>
      <option value="">Dodaj platformu...</option>
      {platforms.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
    </select>
  )
}

export function FeedLinks({ feedId, label, ourLink, connected }: { feedId: string; label: string; ourLink: string; connected: boolean }) {
  const [address, setAddress] = useState('')
  const { save, pending, error } = useSave()
  const toast = useToast()

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ourLink)
      toast('Link je kopiran.')
    } catch {
      toast('Označite link i kopirajte ga ručno.', { bad: true })
    }
  }
  return (
    <ol className="steps">
      <li>
        <b>Iz platforme kod nas.</b> Na platformi {label} otvorite kalendar, izaberite izvoz i zalijepite njihov link ovdje:
        <form className="copy" onSubmit={(event) => { event.preventDefault(); save(() => savePlatformLink(feedId, address), { inPlace: true, done: () => setAddress('') }) }}>
          <input className="in" type="url" required placeholder={connected ? 'Povezano. Novi link upišite samo ako se promijenio.' : 'https://...'} aria-label={`Link kalendara, ${label}`} value={address} autoComplete="off" onChange={(event) => setAddress(event.target.value)} />
          <button className="btn main" disabled={pending}>{pending ? 'Provjeravam...' : 'Poveži'}</button>
        </form>
        {error && <p className="err" role="alert">{error}</p>}
        {connected && <button type="button" className="btn small soft" disabled={pending} onClick={() => save(() => savePlatformLink(feedId, ''))}>Prekini vezu</button>}
      </li>
      <li>
        <b>Od nas na platformu.</b> Kopirajte naš link i dodajte ga na platformi {label} kao uvoz kalendara:
        <div className="copy"><code className="url">{ourLink}</code><button type="button" className="btn" onClick={copy}>Kopiraj</button></div>
        <span className="mut small">Ne objavljujte ovaj link. Ko ga ima, vidi koji su datumi zauzeti (bez imena gostiju).</span>
      </li>
    </ol>
  )
}
