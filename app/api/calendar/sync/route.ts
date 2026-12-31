// Asks the site to read the platforms' calendars again. Anyone may call it: a calendar is
// read at most once in ten minutes, and the answer says nothing about reservations.
import { runCalendarSync } from '@/lib/calendarJob'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST() {
  try {
    await runCalendarSync()
    return Response.json({ ok: true })
  } catch (error) {
    console.error('[calendar]', error)
    return Response.json({ ok: false }, { status: 500 })
  }
}
