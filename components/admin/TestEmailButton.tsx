// components/admin/TestEmailButton.tsx
'use client'

import { useState, useTransition } from 'react'
import { Loader2, Send } from 'lucide-react'
import { sendTestNotification } from '@/actions/settings'

export function TestEmailButton() {
  const [pending, startTransition] = useTransition()
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => setResult(await sendTestNotification()))}
        className="inline-flex items-center gap-2 px-4 py-2 bg-charcoal !text-white text-xs font-sans tracking-widest uppercase hover:bg-charcoal-light disabled:opacity-60"
      >
        {pending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
        Pošalji testni e-mail
      </button>
      {result && (
        <p className={`text-sm font-sans ${result.ok ? 'text-green-700' : 'text-red-700'}`} role="status">
          {result.message}
        </p>
      )}
    </div>
  )
}
