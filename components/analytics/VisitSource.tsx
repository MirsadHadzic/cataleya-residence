// components/analytics/VisitSource.tsx
// Remembers where the visit came from before the visitor opens another page. See lib/visit.ts.
'use client'

import { useEffect } from 'react'
import { currentVisit } from '@/lib/visit'

export function VisitSource() {
  useEffect(() => { currentVisit() }, [])
  return null
}
