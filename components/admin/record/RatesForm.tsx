// components/admin/record/RatesForm.tsx
// Commission rates, the agreed percentage and the daily reminder.
'use client'

import { useState } from 'react'
import { saveRates } from '@/actions/record'
import { parseAmount } from '@/lib/money'
import { useSave } from './Toast'

export interface Rates {
  bookingRate: number
  airbnbRate: number
  otherRate: number
  partnerName: string
  partnerRate: number
  trackFrom: string
  reminderOn: boolean
}

const text = (value: number) => String(value).replace('.', ',')

export function RatesForm({ rates }: { rates: Rates }) {
  const [values, setValues] = useState({
    bookingRate: text(rates.bookingRate), airbnbRate: text(rates.airbnbRate), otherRate: text(rates.otherRate), partnerRate: text(rates.partnerRate),
    partnerName: rates.partnerName, trackFrom: rates.trackFrom, reminderOn: rates.reminderOn,
  })
  const { save, pending, error, setError } = useSave()
  const set = (change: Partial<typeof values>) => setValues((old) => ({ ...old, ...change }))
  const percent = (name: 'bookingRate' | 'airbnbRate' | 'otherRate' | 'partnerRate', label: string) => (
    <label>{label}<input className="in" inputMode="decimal" value={values[name]} onChange={(event) => set({ [name]: event.target.value })} /></label>
  )

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        const [bookingRate, airbnbRate, otherRate, partnerRate] = [values.bookingRate, values.airbnbRate, values.otherRate, values.partnerRate].map((v) => parseAmount(v))
        if (bookingRate === null || airbnbRate === null || otherRate === null || partnerRate === null) {
          setError('Procenat upišite kao broj, npr. 15 ili 15,5.')
          return
        }
        save(() => saveRates({ bookingRate, airbnbRate, otherRate, partnerRate, partnerName: values.partnerName.trim().slice(0, 60), trackFrom: values.trackFrom, reminderOn: values.reminderOn }), { inPlace: true })
      }}
    >
      <div className="fields">
        {percent('bookingRate', 'Provizija Bookinga (%)')}
        {percent('airbnbRate', 'Provizija Airbnba (%)')}
        {percent('otherRate', 'Provizija ostalih platformi (%)')}
        <label>Evidencija se vodi od<input className="in" type="date" required value={values.trackFrom} onChange={(event) => set({ trackFrom: event.target.value })} /></label>
        {percent('partnerRate', 'Dogovoreni dio od direktnih rezervacija (%)')}
        <label>S kim je dogovoreno<input className="in" value={values.partnerName} autoComplete="off" onChange={(event) => set({ partnerName: event.target.value })} /></label>
        <label className="wide check">
          <input type="checkbox" checked={values.reminderOn} onChange={(event) => set({ reminderOn: event.target.checked })} />
          Uveče pošalji mail ako evidencija nije popunjena
        </label>
      </div>
      <p className="mut small para">Provizija se računa po ovom procentu dok ne stigne tačan iznos iz izvještaja platforme. Svaka promjena ostaje u historiji.</p>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn main" disabled={pending}>{pending ? 'Čuvam...' : 'Sačuvaj'}</button>
    </form>
  )
}
