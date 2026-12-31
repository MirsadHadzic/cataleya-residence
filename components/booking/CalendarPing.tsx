// components/booking/CalendarPing.tsx
// A visitor looks at dates: ask the site to read the booking platforms again, so that the
// calendar stays right. The server reads each platform at most once in ten minutes.
'use client'

import { useEffect } from 'react'

let asked = false

export function CalendarPing() {
  useEffect(() => {
    if (asked) return
    asked = true
    fetch('/api/calendar/sync', { method: 'POST', keepalive: true }).catch(() => {})
  }, [])
  return null
}
