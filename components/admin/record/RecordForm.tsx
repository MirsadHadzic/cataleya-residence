// components/admin/record/RecordForm.tsx
// Start of the daily record and the evening reminder.
'use client'

import { useState } from 'react'
import { saveRecordSettings } from '@/actions/record'
import { useSave } from './Toast'

export function RecordForm({ settings }: { settings: { trackFrom: string; reminderOn: boolean } }) {
  const [values, setValues] = useState(settings)
  const { save, pending, error } = useSave()
  return (
    <form onSubmit={(event) => { event.preventDefault(); save(() => saveRecordSettings(values), { inPlace: true }) }}>
      <div className="fields">
        <label>Evidencija se vodi od<input className="in" type="date" required value={values.trackFrom} onChange={(event) => setValues({ ...values, trackFrom: event.target.value })} /></label>
        <label className="wide check">
          <input type="checkbox" checked={values.reminderOn} onChange={(event) => setValues({ ...values, reminderOn: event.target.checked })} />
          Uveče pošalji mail ako evidencija nije popunjena
        </label>
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn main" disabled={pending}>{pending ? 'Čuvam...' : 'Sačuvaj'}</button>
    </form>
  )
}
