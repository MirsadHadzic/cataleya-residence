// Our calendar for a booking platform: /icalendar/<secret>.ics (Airbnb accepts only links
// that end in .ics, Vrbo only ones that contain "icalendar").
import { exportCalendar } from '@/lib/calendarExport'

export const dynamic = 'force-dynamic'

export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const token = (await params).file.match(/^([\w-]{20,64})\.ics$/)?.[1]
  // Browsers say that they are opening a page; platforms do not.
  const readByPlatform = !request.headers.has('sec-fetch-mode')
  const calendar = token ? await exportCalendar(token, readByPlatform) : null
  if (!calendar) return new Response('Not found', { status: 404 })
  return new Response(calendar, {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'inline; filename="cataleya.ics"',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
    },
  })
}
