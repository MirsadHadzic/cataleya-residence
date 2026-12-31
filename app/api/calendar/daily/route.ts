// Runs once a day (see vercel.json): reads the calendars and reminds the hosts what is missing.
import { runCalendarSync, sendDailyReminder } from '@/lib/calendarJob'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request: Request) {
  // Vercel sends this header by itself when CRON_SECRET is set.
  const secret = process.env.CRON_SECRET
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ ok: false }, { status: 401 })
  }
  const feeds = await runCalendarSync()
  const reminder = await sendDailyReminder()
  return Response.json({ ok: true, feeds: feeds.length, failed: feeds.filter((f) => !f.ok).length, reminder })
}
