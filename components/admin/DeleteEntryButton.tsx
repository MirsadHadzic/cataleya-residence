// components/admin/DeleteEntryButton.tsx
// "Obriši" for a booking or a booking request, confirmed with a second click
// (no browser pop-up). The question disappears after a few seconds.
'use client'

import { useEffect, useState, useTransition } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { deleteBooking } from '@/actions/adminBooking'
import { deleteInquiry } from '@/actions/inquiries'

interface Props {
  kind: 'booking' | 'inquiry'
  id: string
  /** Guest name, read out by screen readers */
  guestName: string
  /** Extra line shown with the question, e.g. what stays after deleting */
  note?: string
}

export function DeleteEntryButton({ kind, id, guestName, note }: Props) {
  const [armed, setArmed] = useState(false)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()

  useEffect(() => {
    if (!armed || pending) return
    const timer = setTimeout(() => setArmed(false), 6000)
    return () => clearTimeout(timer)
  }, [armed, pending])

  const remove = () =>
    start(async () => {
      const result = kind === 'booking' ? await deleteBooking(id) : await deleteInquiry(id)
      if (!result.ok) {
        setError(result.message)
        setArmed(false)
      }
    })

  return (
    <div className="flex flex-col gap-1.5">
      {error && <p className="text-xs font-sans p-2 bg-red-50 text-red-600">{error}</p>}
      {armed ? (
        <div className="flex flex-col gap-1.5" role="group" aria-label={`Potvrda brisanja: ${guestName}`}>
          <p className="max-w-[12rem] text-[11px] font-sans leading-snug">
            <span className="block text-red-700">Obrisati zauvijek?</span>
            <span className="block text-gray-600">Ne može se vratiti.{note ? ` ${note}` : ''}</span>
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-600 text-white text-[11px] font-sans hover:bg-red-700 transition-colors disabled:opacity-60"
            >
              {pending ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
              Da, obriši
            </button>
            <button
              type="button"
              onClick={() => setArmed(false)}
              disabled={pending}
              className="text-[11px] font-sans text-gray-600 hover:text-charcoal underline-offset-2 hover:underline"
            >
              Ne
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setError('')
            setArmed(true)
          }}
          className="self-start inline-flex items-center gap-1 text-[11px] font-sans text-gray-600 hover:text-red-600 transition-colors"
          aria-label={`Obriši: ${guestName}`}
        >
          <Trash2 size={11} />
          Obriši
        </button>
      )}
    </div>
  )
}
