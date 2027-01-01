// components/admin/record/Filters.tsx
// Selects that change the address of the page, so a filtered page can be bookmarked or shared.
'use client'

import { useTransition } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

export interface Filter {
  name: string
  label: string
  value: string
  options: [string, string][]
}

export function useQuery() {
  const router = useRouter()
  const pathname = usePathname()
  const current = useSearchParams()
  const [pending, start] = useTransition()
  const set = (values: Record<string, string>) => {
    const query = new URLSearchParams(current.toString())
    for (const [name, value] of Object.entries(values)) {
      if (value) query.set(name, value)
      else query.delete(name)
    }
    start(() => router.replace(`${pathname}?${query}`, { scroll: false }))
  }
  return { set, pending }
}

export function Filters({ filters, children }: { filters: Filter[]; children?: React.ReactNode }) {
  const { set, pending } = useQuery()
  return (
    <div className="flt" aria-busy={pending}>
      {filters.map(({ name, label, value, options }) => (
        <select key={name} aria-label={label} value={value} onChange={(event) => set({ [name]: event.target.value })}>
          {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select>
      ))}
      {children}
    </div>
  )
}

/** € and KM: only changes how amounts are shown. */
export function CurrencyFilter({ value }: { value: 'EUR' | 'BAM' }) {
  const { set } = useQuery()
  return (
    <span className="cur" role="group" aria-label="Valuta">
      {([['EUR', '€'], ['BAM', 'KM']] as const).map(([key, label]) => (
        <button key={key} type="button" aria-pressed={key === value} onClick={() => set({ currency: key === 'EUR' ? '' : key })}>{label}</button>
      ))}
    </span>
  )
}

export function DateRange({ from, to }: { from: string; to: string }) {
  const { set } = useQuery()
  return (
    <div className="flt dates">
      <label>Od <input className="in" type="date" defaultValue={from} onChange={(event) => event.target.value && set({ from: event.target.value })} /></label>
      <label>do <input className="in" type="date" defaultValue={to} onChange={(event) => event.target.value && set({ to: event.target.value })} /></label>
    </div>
  )
}
