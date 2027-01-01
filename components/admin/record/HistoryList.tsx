// components/admin/record/HistoryList.tsx
// Lines of the change history: when, who and what.
import type { AuditLog } from '@prisma/client'
import { TIME_ZONE } from '@/lib/dates'

const WHO: Record<string, string> = { PARTNER: 'Administrator', ADMIN: 'Vlasnik', ENTRY: 'Unos', SITE: 'Sajt', SYNC: 'Kalendar', IMPORT: 'Izvještaj' }

function when(date: Date): string {
  const part = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE, day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => part.find((p) => p.type === type)?.value ?? ''
  return `${get('day')}. ${get('month')}. ${get('year')}. ${get('hour')}:${get('minute')}`
}

export function HistoryList({ lines, empty }: { lines: AuditLog[]; empty: string }) {
  if (lines.length === 0) return <p className="mut para">{empty}</p>
  return (
    <ul className="hist">
      {lines.map((line) => (
        <li key={line.id}><span className="mut">{when(line.createdAt)}, {WHO[line.actor] ?? line.actor}</span><br />{line.text}</li>
      ))}
    </ul>
  )
}
