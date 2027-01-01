// components/admin/record/Toast.tsx
// Short messages at the bottom of the screen, and one way to save anything in the admin.
'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useTransition } from 'react'
import type { ActionResult } from '@/actions/record'

type Show = (text: string, options?: { undo?: () => void; bad?: boolean }) => void
const ToastContext = createContext<Show>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<{ text: string; undo?: () => void; bad?: boolean } | null>(null)
  const show = useCallback<Show>((text, options) => setToast({ text, ...options }), [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), toast.undo || toast.bad ? 9000 : 5000)
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status">
        {toast && (
          <p className={`adm-toast ${toast.bad ? 'bad' : ''}`}>
            <span>{toast.text}</span>
            {toast.undo && <button type="button" onClick={() => { toast.undo?.(); setToast(null) }}>Vrati</button>}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  )
}

/** Runs a server action, shows its answer, and keeps the error text for forms that show it in place. */
export function useSave() {
  const toast = useToast()
  const [pending, start] = useTransition()
  const [error, setError] = useState('')

  const save = useCallback(
    <T,>(work: () => Promise<ActionResult<T>>, options: { done?: (value: T) => void; undo?: (value: T) => void; failed?: () => void; inPlace?: boolean } = {}) =>
      start(async () => {
        setError('')
        let result: ActionResult<T>
        try {
          result = await work()
        } catch {
          result = { ok: false, message: 'Nema veze sa serverom ili je prijava istekla. Osvježite stranicu.' }
        }
        if (!result.ok) {
          setError(result.message)
          if (!options.inPlace) toast(result.message, { bad: true })
          options.failed?.()
          return
        }
        const { value, message } = result
        if (message) toast(message, options.undo ? { undo: () => options.undo!(value) } : undefined)
        options.done?.(value)
      }),
    [toast]
  )
  return useMemo(() => ({ save, pending, error, setError }), [save, pending, error])
}
