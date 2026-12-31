// components/admin/record/Wizard.tsx
// New reservation: one question on the screen at a time, big buttons, only the price is typed.
// Nights that are taken cannot be chosen, so there is nothing to check afterwards.
'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  BedDouble, Camera, Check, ChevronLeft, ChevronRight, CircleHelp, DoorOpen, Ellipsis, Heart, Mail, MapPin, MessageSquare, Phone,
  Search, Undo2, Users, X, type LucideIcon,
} from 'lucide-react'
import { saveNewStay } from '@/actions/record'
import { DIRECT_CHOICES, FOUND_VIA, foundLabel, getChannel } from '@/lib/channels'
import { FREQUENT_COUNTRIES, countryList, countryName } from '@/lib/countries'
import { addDays, addMonths, countNights, eachNight, monthName, monthOf, monthRange, nightsOf, shortDay, stayText } from '@/lib/dates'
import type { Range } from '@/lib/ledger'
import { formatMoney, fromEur, parseAmount, toEur, type Currency } from '@/lib/money'
import { weekdayOf } from '@/lib/report'
import { CurrencySwitch } from './Buttons'
import { useSave } from './Toast'

export interface WizardApartment {
  id: string
  name: string
  /** EUR for a night, and the seasons that change it */
  price: number
  seasons: (Range & { price: number })[]
  /** Stays and closed dates */
  taken: Range[]
  /** Platforms whose reservations come in by themselves */
  connected: string[]
}

const STEPS = ['apartment', 'dates', 'channel', 'found', 'country', 'price'] as const
type Step = (typeof STEPS)[number]

const CHANNEL_ICONS: Record<string, LucideIcon> = {
  PHONE: Phone, WHATSAPP: MessageSquare, INSTAGRAM: Camera, FACEBOOK: Users, EMAIL: Mail, IN_PERSON: DoorOpen, OTHER_DIRECT: Ellipsis,
}
const FOUND_ICONS: Record<string, LucideIcon> = {
  GOOGLE: Search, INSTAGRAM: Camera, FACEBOOK: Users, BOOKING: BedDouble, AIRBNB: BedDouble, REFERRAL: Heart, RETURNING: Undo2, PASSING: MapPin, UNKNOWN: CircleHelp,
}
const OTHER_COUNTRIES = countryList().filter(({ code }) => !FREQUENT_COUNTRIES.includes(code))

interface Draft {
  apartment: string
  from: string
  to: string
  channel: string
  found: string | null
  country: string | null
  amount: string
  currency: Currency
  guest: string
  phone: string
}

export function Wizard({ apartments, today, start }: {
  apartments: WizardApartment[]; today: string; start: { apartment: string; from: string; to: string }
}) {
  const [draft, setDraft] = useState<Draft>({
    ...start, channel: '', found: null, country: null, amount: '', currency: 'BAM', guest: '', phone: '',
  })
  const [step, setStep] = useState<Step>(!start.apartment ? 'apartment' : start.from && start.to ? 'channel' : 'dates')
  const [trail, setTrail] = useState<Step[]>([])
  const [saved, setSaved] = useState(false)
  const router = useRouter()
  const { save, pending, error, setError } = useSave()
  const title = useRef<HTMLHeadingElement>(null)
  const amountInput = useRef<HTMLInputElement>(null)

  const apartment = apartments.find((a) => a.id === draft.apartment)
  const isPlatform = draft.channel !== '' && getChannel(draft.channel).kind === 'PLATFORM'
  // A guest from a platform found us there, so that question is skipped.
  const steps = STEPS.filter((s) => s !== 'found' || !isPlatform)
  const position = steps.indexOf(step) + 1
  const nights = draft.from && draft.to ? nightsOf(draft.from, draft.to) : 0

  useEffect(() => {
    if (step === 'price' && !saved) amountInput.current?.focus()
    else title.current?.focus()
    window.scrollTo(0, 0)
  }, [step, saved])

  const change = (values: Partial<Draft>) => setDraft((old) => ({ ...old, ...values }))
  const go = (next: Step) => { setTrail((old) => [...old, step]); setStep(next); setError('') }
  const back = () => { setStep(trail[trail.length - 1]); setTrail((old) => old.slice(0, -1)); setError('') }
  const restart = () => {
    setDraft({ apartment: '', from: '', to: '', channel: '', found: null, country: null, amount: '', currency: draft.currency, guest: '', phone: '' })
    setTrail([]); setSaved(false); setStep('apartment')
  }

  const submit = () => {
    const amount = parseAmount(draft.amount)
    if (!amount || amount <= 0) {
      setError('Upišite cijenu, npr. 160.')
      amountInput.current?.focus()
      return
    }
    save(() => saveNewStay({
      apartmentId: draft.apartment, from: draft.from, to: draft.to, channel: draft.channel, foundVia: draft.found, country: draft.country,
      amount, currency: draft.currency, guest: draft.guest, phone: draft.phone,
    // A refused stay usually means that somebody booked in the meantime: show the new dates.
    }), { inPlace: true, done: () => setSaved(true), failed: () => router.refresh() })
  }

  if (saved && apartment) {
    const amount = parseAmount(draft.amount) ?? 0
    const lines: [string, string][] = [
      ['Apartman', apartment.name], ['Boravak', `${stayText(draft.from, draft.to)}, ${countNights(nights)}`],
      ['Rezervisao', getChannel(draft.channel).label], ...(isPlatform ? [] : [['Našao nas', foundLabel(draft.found)] as [string, string]]),
      ['Država', countryName(draft.country)], ['Cijena', formatMoney(toEur(amount, draft.currency), draft.currency)],
    ]
    return (
      <div className="wiz page done">
        <span className="ok"><Check size={32} strokeWidth={2.4} /></span>
        <h2 ref={title} tabIndex={-1}>Sačuvano</h2>
        <dl>{lines.map(([key, value]) => <div key={key} className="line"><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
        {draft.to > today && apartment.connected.length > 0 && <p className="mut hint">Datumi se zatvaraju i na povezanim platformama.</p>}
        <Link className="btn main tall full" href={`/admin?month=${monthOf(draft.from)}`}>Gotovo</Link>
        <button type="button" className="btn soft tall full" onClick={restart}>Upiši još jednu</button>
      </div>
    )
  }

  const known = [
    step !== 'apartment' && apartment?.name,
    step !== 'dates' && nights > 0 && stayText(draft.from, draft.to),
    position > 3 && draft.channel && getChannel(draft.channel).label,
    position > 4 && !isPlatform && draft.found && foundLabel(draft.found),
  ].filter(Boolean) as string[]

  const manualPlatforms = (['BOOKING', 'AIRBNB'] as const).filter((key) => !apartment?.connected.includes(key))
  const automatic = apartment?.connected.map((key) => getChannel(key).label) ?? []

  const questions: Record<Step, { title: string; hint?: string; body: React.ReactNode }> = {
    apartment: {
      title: 'Koji apartman?',
      body: (
        <div className="opts one">
          {apartments.map((a) => (
            <Option key={a.id} label={a.name} chosen={a.id === draft.apartment}
              onClick={() => { change(a.id === draft.apartment ? {} : { apartment: a.id, to: '' }); go('dates') }} />
          ))}
        </div>
      ),
    },
    dates: {
      title: !draft.from ? 'Kojeg dana gost dolazi?' : !draft.to ? 'Kojeg dana odlazi?' : `${stayText(draft.from, draft.to)}, ${countNights(nights)}`,
      hint: !draft.from ? 'Klikni dan dolaska.' : !draft.to ? `Dolazak: ${shortDay(draft.from)}. Klikni dan odlaska.` : 'Ako nije tačno, klikni ponovo dan dolaska.',
      body: apartment && (
        <>
          <Calendar taken={apartment.taken} from={draft.from} to={draft.to} today={today} onChange={(from, to) => change({ from, to })} />
          {nights > 0 && <button type="button" className="btn main tall full" onClick={() => go('channel')}>Dalje</button>}
        </>
      ),
    },
    channel: {
      title: 'Kako je gost rezervisao?',
      hint: automatic.length ? `${[...automatic, 'sajt'].join(', ')}: ulaze sami, njih ne upisuješ.` : 'Rezervacije sa sajta ulaze same.',
      body: (
        <div className="opts">
          {DIRECT_CHOICES.map((c) => (
            <Option key={c.key} label={c.label} icon={CHANNEL_ICONS[c.key]} chosen={c.key === draft.channel} onClick={() => { change({ channel: c.key }); go('found') }} />
          ))}
          {manualPlatforms.map((key) => (
            <Option key={key} label={getChannel(key).label} icon={BedDouble} chosen={key === draft.channel} onClick={() => { change({ channel: key, found: null }); go('country') }} />
          ))}
        </div>
      ),
    },
    found: {
      title: 'Gdje nas je našao?',
      hint: 'Pitaj gosta: „Kako ste čuli za nas?“',
      body: (
        <div className="opts">
          {FOUND_VIA.map((f) => (
            <Option key={f.key} label={f.label} icon={FOUND_ICONS[f.key]} chosen={f.key === draft.found} onClick={() => { change({ found: f.key }); go('country') }} />
          ))}
        </div>
      ),
    },
    country: {
      title: 'Odakle je gost?',
      body: (
        <>
          <div className="opts">
            {FREQUENT_COUNTRIES.map((code) => (
              <Option key={code} label={countryName(code)} chosen={code === draft.country} onClick={() => { change({ country: code }); go('price') }} />
            ))}
          </div>
          <div className="other">
            <select aria-label="Druga država" value={OTHER_COUNTRIES.some((c) => c.code === draft.country) ? draft.country! : ''}
              onChange={(event) => { if (event.target.value) { change({ country: event.target.value }); go('price') } }}>
              <option value="">Druga država...</option>
              {OTHER_COUNTRIES.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
            </select>
            <button type="button" className="btn soft" onClick={() => { change({ country: null }); go('price') }}>Ne zna se</button>
          </div>
        </>
      ),
    },
    price: {
      title: 'Koliko plaća ukupno?',
      hint: `Za ${countNights(nights)}, ne po noći.`,
      body: apartment && nights > 0 && (
        <Price
          draft={draft} nights={nights} listPrice={listPriceOf(apartment, draft.from, nights)} change={change} error={error}
          clearError={() => setError('')} input={amountInput} pending={pending} submit={submit}
        />
      ),
    },
  }
  const question = questions[step]

  return (
    <div className="wiz page">
      <header>
        {trail.length > 0
          ? <button type="button" className="x" onClick={back} aria-label="Nazad"><ChevronLeft size={20} /></button>
          : <span className="x ghost" />}
        <span className="mut">Korak {position} od {steps.length}</span>
        <Link className="x" href="/admin" aria-label="Zatvori"><X size={20} /></Link>
      </header>
      <div className="progress"><i style={{ width: `${(position / steps.length) * 100}%` }} /></div>
      {known.length > 0 && <p className="known">{known.map((text) => <span key={text}>{text}</span>)}</p>}
      <h2 ref={title} tabIndex={-1}>{question.title}</h2>
      {question.hint && <p className="mut hint">{question.hint}</p>}
      {question.body}
    </div>
  )
}

function Option({ label, icon: Icon, chosen, onClick }: { label: string; icon?: LucideIcon; chosen: boolean; onClick: () => void }) {
  return <button type="button" className="opt" aria-pressed={chosen} onClick={onClick}>{Icon && <Icon size={24} strokeWidth={1.6} />}{label}</button>
}

/** The site's rule: the season on the day of arrival decides the price of the whole stay. */
function listPriceOf(apartment: WizardApartment, from: string, nights: number): number {
  const season = apartment.seasons.filter((s) => s.from <= from && from < s.to).sort((a, b) => (a.from < b.from ? 1 : -1))[0]
  return (season?.price ?? apartment.price) * nights
}

const MAX_NIGHTS = 90

function Calendar({ taken, from, to, today, onChange }: {
  taken: Range[]; from: string; to: string; today: string; onChange: (from: string, to: string) => void
}) {
  const [month, setMonth] = useState(monthOf(from || today))
  const range = monthRange(month)
  const isTaken = (night: string) => taken.some((t) => t.from <= night && night < t.to)
  // The guest can leave at the latest on the day when the next one arrives.
  let limit = ''
  if (from && !to) {
    limit = addDays(from, 1)
    while (!isTaken(limit) && nightsOf(from, limit) < MAX_NIGHTS) limit = addDays(limit, 1)
  }
  return (
    <>
      <div className="mon wide">
        <button type="button" onClick={() => setMonth(addMonths(month, -1))} aria-label="Prethodni mjesec"><ChevronLeft size={20} /></button>
        <b>{monthName(month)}</b>
        <button type="button" onClick={() => setMonth(addMonths(month, 1))} aria-label="Sljedeći mjesec"><ChevronRight size={20} /></button>
      </div>
      <div className="cal">
        {['pon', 'uto', 'sri', 'čet', 'pet', 'sub', 'ned'].map((day) => <span key={day} aria-hidden="true">{day}</span>)}
        {Array.from({ length: weekdayOf(range.from) - 1 }, (_, i) => <i key={i} />)}
        {eachNight(range.from, range.to).map((day) => {
          const canLeave = limit !== '' && day > from && day <= limit
          const usable = canLeave || !isTaken(day)
          const chosen = day === from || day === to
          const inside = to !== '' && day > from && day < to
          return (
            <button
              key={day} type="button" disabled={!usable} aria-pressed={chosen} aria-label={`${shortDay(day)}${usable ? '' : ', zauzeto'}`}
              className={`day ${chosen ? 'chosen' : inside ? 'inside' : ''} ${day === today ? 'today-mark' : ''}`}
              onClick={() => (canLeave ? onChange(from, day) : onChange(day, ''))}
            >
              {Number(day.slice(8))}
            </button>
          )
        })}
      </div>
      <p className="mut small">Precrtani dani su zauzeti.</p>
    </>
  )
}

function Price({ draft, nights, listPrice, change, error, clearError, input, pending, submit }: {
  draft: Draft; nights: number; listPrice: number; change: (values: Partial<Draft>) => void; error: string; clearError: () => void
  input: React.RefObject<HTMLInputElement>; pending: boolean; submit: () => void
}) {
  const amount = parseAmount(draft.amount)
  const sign = draft.currency === 'BAM' ? 'KM' : '€'
  const suggested = Math.round(fromEur(listPrice, draft.currency))
  return (
    <form onSubmit={(event) => { event.preventDefault(); submit() }}>
      <div className="bigprice">
        <input
          ref={input} inputMode="decimal" autoComplete="off" placeholder="0" aria-label="Ukupna cijena" aria-invalid={Boolean(error)}
          value={draft.amount} onChange={(event) => { change({ amount: event.target.value }); clearError() }}
        />
        <CurrencySwitch value={draft.currency} onChange={(currency) => change({ currency })} />
      </div>
      <p className="mut per" role="status">{amount && amount > 0 ? `To je ${Math.round(amount / nights)} ${sign} po noći.` : ''}</p>
      <button type="button" className="btn soft" onClick={() => { change({ amount: String(suggested) }); clearError() }}>
        Po cjenovniku: {suggested.toLocaleString('de-DE')} {sign}
      </button>
      <details>
        <summary>Ime i telefon (nije obavezno)</summary>
        <label className="f">Ime gosta<input className="in" value={draft.guest} autoComplete="off" onChange={(event) => change({ guest: event.target.value })} /></label>
        <label className="f">Telefon<input className="in" inputMode="tel" value={draft.phone} autoComplete="off" onChange={(event) => change({ phone: event.target.value })} /></label>
      </details>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn gold tall full" disabled={pending}>{pending ? 'Čuvam...' : 'Sačuvaj'}</button>
    </form>
  )
}
