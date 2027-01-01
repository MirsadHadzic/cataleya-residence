// components/admin/record/Buttons.tsx
// Small interactive parts of the daily record: "not reserved", price, answers and refresh.
'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  answerQuestion, cancelReservation, closeDates, markNightsEmpty, openDates, savePrice, sendConfirmation, undoNightsEmpty, type NightRange,
} from '@/actions/record'
import { parseAmount, type Currency } from '@/lib/money'
import { useSave } from './Toast'

export function CurrencySwitch({ value, onChange }: { value: Currency; onChange: (value: Currency) => void }) {
  return (
    <span className="cur" role="group" aria-label="Valuta">
      {([['BAM', 'KM'], ['EUR', '€']] as const).map(([key, label]) => (
        <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)}>{label}</button>
      ))}
    </span>
  )
}

/** Marks nights as "not reserved", with a way back for a wrong tap. */
export function MarkEmptyButton({ ranges, label, className = 'btn', goTo }: {
  ranges: NightRange[]; label: string; className?: string; goTo?: string
}) {
  const router = useRouter()
  const { save, pending } = useSave()
  return (
    <button
      type="button" className={className} disabled={pending}
      onClick={() => save(() => markNightsEmpty(ranges), {
        done: () => { if (goTo) router.push(goTo) },
        undo: (marked) => save(() => undoNightsEmpty(marked)),
      })}
    >
      {pending ? 'Zapisujem...' : label}
    </button>
  )
}

/** Takes back "not reserved" for nights that were marked earlier. */
export function UnmarkButton({ apartmentId, nights, goTo }: { apartmentId: string; nights: string[]; goTo: string }) {
  const router = useRouter()
  const { save, pending } = useSave()
  return (
    <button type="button" className="btn soft tall" disabled={pending}
      onClick={() => save(() => undoNightsEmpty([{ apartmentId, nights }]), { done: () => router.push(goTo) })}>
      Poništi, još ne znam
    </button>
  )
}

export function PriceForm({ id, label, currency = 'BAM' }: { id: string; label: string; currency?: Currency }) {
  const [amount, setAmount] = useState('')
  const [unit, setUnit] = useState<Currency>(currency)
  const { save, pending, error, setError } = useSave()
  const input = useRef<HTMLInputElement>(null)

  return (
    <form
      className="price"
      onSubmit={(event) => {
        event.preventDefault()
        const value = parseAmount(amount)
        if (!value || value <= 0) {
          setError('Upišite cijenu, npr. 160.')
          input.current?.focus()
          return
        }
        save(() => savePrice(id, value, unit), { done: () => setAmount(''), inPlace: true })
      }}
    >
      <input
        ref={input} inputMode="decimal" autoComplete="off" placeholder="ukupno" aria-label={label}
        aria-invalid={Boolean(error)} value={amount} onChange={(event) => { setAmount(event.target.value); setError('') }}
      />
      <CurrencySwitch value={unit} onChange={setUnit} />
      <button className="btn main" disabled={pending}>{pending ? 'Čuvam...' : 'Sačuvaj'}</button>
      {error && <p className="red small" role="alert">{error}</p>}
    </form>
  )
}

/** "Booking closed these dates. Was it you?" */
export function QuestionButtons({ id }: { id: string }) {
  const { save, pending } = useSave()
  return (
    <span className="acts">
      <button type="button" className="btn" disabled={pending} onClick={() => save(() => answerQuestion(id, true))}>Da, ja sam zatvorio</button>
      <button type="button" className="btn main" disabled={pending} onClick={() => save(() => answerQuestion(id, false))}>Ne, drugi gost</button>
    </span>
  )
}

/** The platform's calendar shows a closed date as a reservation: the host can say that there is no guest. */
export function NotReservationButton({ id }: { id: string }) {
  const router = useRouter()
  const { save, pending } = useSave()
  const [sure, setSure] = useState(false)
  return (
    <button type="button" className="btn soft" disabled={pending}
      onClick={() => (sure ? save(() => answerQuestion(id, true), { done: () => router.push('/admin') }) : setSure(true))}>
      {sure ? 'Sigurno? Klikni još jednom' : 'Ovo nije gost, samo sam zatvorio datume'}
    </button>
  )
}

/** Two steps: first why, then done. Nothing is ever deleted. */
export function CancelButtons({ id, label = 'Otkaži rezervaciju' }: { id: string; label?: string }) {
  const router = useRouter()
  const { save, pending } = useSave()
  const [open, setOpen] = useState(false)
  const cancel = (mistake: boolean) => save(() => cancelReservation(id, mistake), { done: () => router.push('/admin/bookings') })
  if (!open) return <button type="button" className="btn soft" onClick={() => setOpen(true)}>{label}</button>
  return (
    <div className="acts" role="group" aria-label={label}>
      <button type="button" className="btn main" disabled={pending} onClick={() => cancel(false)}>Gost je otkazao</button>
      <button type="button" className="btn" disabled={pending} onClick={() => cancel(true)}>Pogrešno sam upisao</button>
      <button type="button" className="btn soft" disabled={pending} onClick={() => setOpen(false)}>Ipak ne</button>
    </div>
  )
}

export function SendConfirmationButton({ id }: { id: string }) {
  const { save, pending } = useSave()
  return (
    <button type="button" className="btn soft" disabled={pending} onClick={() => save(() => sendConfirmation(id))}>
      {pending ? 'Šaljem...' : 'Pošalji gostu potvrdu na email'}
    </button>
  )
}

export function CloseDatesForm({ apartments }: { apartments: { id: string; name: string }[] }) {
  const { save, pending, error } = useSave()
  const form = useRef<HTMLFormElement>(null)
  return (
    <form
      ref={form}
      onSubmit={(event) => {
        event.preventDefault()
        const get = (name: string) => String(new FormData(form.current!).get(name) ?? '')
        save(() => closeDates(get('apartment'), get('from'), get('to'), get('reason')), { inPlace: true, done: () => form.current?.reset() })
      }}
    >
      <div className="fields">
        <label className="wide">Apartman<select name="apartment">{apartments.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>Od<input className="in" type="date" name="from" required /></label>
        <label>Do<input className="in" type="date" name="to" required /></label>
        <label className="wide">Razlog (nije obavezno)<input className="in" name="reason" placeholder="npr. krečenje" /></label>
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn main" disabled={pending}>{pending ? 'Zatvaram...' : 'Zatvori datume'}</button>
    </form>
  )
}

export function OpenDatesButton({ id, label }: { id: string; label: string }) {
  const { save, pending } = useSave()
  return <button type="button" className="btn small soft" disabled={pending} aria-label={`Otvori ${label}`} onClick={() => save(() => openDates(id))}>Otvori</button>
}

/** Reads old calendars again when somebody opens the page, then shows what is new. */
export function CalendarRefresh({ stale }: { stale: boolean }) {
  const router = useRouter()
  useEffect(() => {
    if (!stale) return
    const controller = new AbortController()
    fetch('/api/calendar/sync', { method: 'POST', signal: controller.signal })
      .then((response) => { if (response.ok) router.refresh() })
      .catch(() => {})
    return () => controller.abort()
  }, [stale, router])
  return null
}
