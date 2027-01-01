// components/admin/record/StayForm.tsx
// Changing a reservation. Fields that the system recorded by itself are not offered at all.
'use client'

import { useState } from 'react'
import { saveChanges } from '@/actions/record'
import { DIRECT_CHOICES, FOUND_VIA, PLATFORM_CHANNELS } from '@/lib/channels'
import { countryList } from '@/lib/countries'
import type { StayChanges } from '@/lib/record'
import { useSave } from './Toast'

export interface StayFormValues {
  id: string
  apartmentId: string
  from: string
  to: string
  channel: string
  foundVia: string | null
  country: string | null
  guest: string | null
  phone: string | null
  email: string | null
  guests: number
  notes: string | null
}

export function StayForm({ stay, apartments, lockedDates, lockedChannel, direct, deal }: {
  stay: StayFormValues; apartments: { id: string; name: string }[]
  lockedDates: boolean; lockedChannel: boolean; direct: boolean
  /** Only for the partner's login: does this stay count towards the agreed percentage */
  deal: { counts: boolean; rate: number } | null
}) {
  const [values, setValues] = useState(stay)
  const [counts, setCounts] = useState(deal?.counts)
  const { save, pending, error } = useSave()
  const set = (change: Partial<StayFormValues>) => setValues((old) => ({ ...old, ...change }))

  const submit = () => {
    const changes: StayChanges = {
      country: values.country, guest: values.guest, phone: values.phone, email: values.email, guests: values.guests, notes: values.notes,
      ...(lockedDates ? {} : { apartmentId: values.apartmentId, from: values.from, to: values.to }),
      ...(lockedChannel ? {} : { channel: values.channel }),
      ...(direct ? { foundVia: values.foundVia } : {}),
      ...(deal && counts !== deal.counts ? { partnerShare: counts } : {}),
    }
    save(() => saveChanges(stay.id, changes), { inPlace: true })
  }

  return (
    <form onSubmit={(event) => { event.preventDefault(); submit() }}>
      <div className="fields">
        {!lockedDates && (
          <>
            <label className="wide">Apartman
              <select value={values.apartmentId} onChange={(e) => set({ apartmentId: e.target.value })}>
                {apartments.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
            <label>Dolazak<input className="in" type="date" required value={values.from} onChange={(e) => set({ from: e.target.value })} /></label>
            <label>Odlazak<input className="in" type="date" required value={values.to} onChange={(e) => set({ to: e.target.value })} /></label>
          </>
        )}
        {!lockedChannel && (
          <label>Kako je rezervisao
            <select value={values.channel} onChange={(e) => set({ channel: e.target.value })}>
              {[...DIRECT_CHOICES, ...PLATFORM_CHANNELS].map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
          </label>
        )}
        {direct && (
          <label>Gdje nas je našao
            <select value={values.foundVia ?? ''} onChange={(e) => set({ foundVia: e.target.value || null })}>
              <option value="">Nije upisano</option>
              {FOUND_VIA.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
            </select>
          </label>
        )}
        <label>Država gosta
          <select value={values.country ?? ''} onChange={(e) => set({ country: e.target.value || null })}>
            <option value="">Nije upisano</option>
            {countryList().map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </label>
        <label>Broj gostiju<input className="in" type="number" min={1} max={20} value={values.guests} onChange={(e) => set({ guests: Number(e.target.value) })} /></label>
        <label>Ime gosta<input className="in" value={values.guest ?? ''} autoComplete="off" onChange={(e) => set({ guest: e.target.value })} /></label>
        <label>Telefon<input className="in" inputMode="tel" value={values.phone ?? ''} autoComplete="off" onChange={(e) => set({ phone: e.target.value })} /></label>
        <label className="wide">Email<input className="in" type="email" value={values.email ?? ''} autoComplete="off" onChange={(e) => set({ email: e.target.value })} /></label>
        <label className="wide">Napomena<textarea className="in" value={values.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} /></label>
        {deal && (
          <label className="wide check">
            <input type="checkbox" checked={counts} onChange={(e) => setCounts(e.target.checked)} />
            Ulazi u dogovoreni dio ({String(deal.rate).replace('.', ',')}%)
          </label>
        )}
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn main" disabled={pending}>{pending ? 'Čuvam...' : 'Sačuvaj promjene'}</button>
    </form>
  )
}
