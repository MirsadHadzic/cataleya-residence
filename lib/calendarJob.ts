// lib/calendarJob.ts
// Work that runs by itself: calendars are read again, hosts are told about double bookings,
// and once a day about nights and prices that are still missing.
import { revalidatePath } from 'next/cache'
import { findTasks, loadAdminData } from '@/lib/adminData'
import { getChannel } from '@/lib/channels'
import { countNights, nightsOf, nightsText, stayText, todayKey } from '@/lib/dates'
import { syncCalendars, type FeedResult, type SyncOptions } from '@/lib/calendarSync'
import { sendHostMessage } from '@/lib/email'
import { prisma } from '@/lib/prisma'
import { revalidatePublicPages } from '@/lib/revalidate'
import { SITE_URL } from '@/lib/site'

async function hostAddress(): Promise<string | undefined> {
  const settings = await prisma.siteSettings.findFirst({ select: { bookingEmail: true } })
  return settings?.bookingEmail || process.env.BOOKING_EMAIL
}

export async function runCalendarSync(options: SyncOptions = {}): Promise<FeedResult[]> {
  const results = await syncCalendars(options)
  if (results.some((result) => result.changed)) {
    revalidatePublicPages()
    revalidatePath('/admin', 'layout')
  }
  const conflicts = results.flatMap((result) => result.conflicts)
  if (conflicts.length > 0) {
    await sendHostMessage({
      subject: `Preklapanje: ${[...new Set(conflicts.map((c) => c.apartmentName))].join(', ')}`,
      lines: [
        'Dvije rezervacije drže iste noći:',
        ...conflicts.map((c) => `${c.stays[0]} i ${c.stays[1]}`),
        'Javite se odmah jednom gostu i ponudite mu drugi apartman ili termin.',
      ],
      button: { label: 'Otvori evidenciju', url: `${SITE_URL}/admin` },
    }, await hostAddress())
  }
  return results
}

/** Lines of the daily reminder; empty when nothing is missing. */
export function reminderLines(data: Awaited<ReturnType<typeof loadAdminData>>): string[] {
  const { gaps, withoutPrice, questions, brokenFeeds } = findTasks(data)
  const name = (id: string) => data.apartments.find((a) => a.id === id)?.name ?? ''
  return [
    ...gaps.map((g) => `${name(g.apartmentId)}: ${countNights(nightsOf(g.from, g.to))}, ${nightsText(g.from, g.to)}. Je li neko spavao?`),
    ...withoutPrice.map((s) => `${name(s.apartmentId)}: ${getChannel(s.channel).label}, ${stayText(s.from, s.to)}. Nedostaje cijena.`),
    ...questions.map((q) => `${name(q.apartmentId)}: ${getChannel(q.channel).label} je zatvorio ${stayText(q.from, q.to)}. Jeste li to vi?`),
    ...brokenFeeds.map((f) => `${name(f.apartmentId)}: kalendar ${getChannel(f.channel).label} se ne čita. ${f.lastError}`),
  ]
}

/** At most one message a day, whoever calls it and how often. */
export async function sendDailyReminder(now = new Date()): Promise<'sent' | 'nothing' | 'off' | 'failed'> {
  const data = await loadAdminData(now)
  if (!data.settings.reminderOn) return 'off'
  const lines = reminderLines(data)
  if (lines.length === 0) return 'nothing'
  const today = todayKey(now)
  const { count } = await prisma.reportSettings.updateMany({
    where: { id: 'main', OR: [{ reminderSentOn: null }, { reminderSentOn: { not: today } }] }, data: { reminderSentOn: today },
  })
  if (count === 0) return 'nothing'
  const { sent } = await sendHostMessage({
    subject: 'Popunite evidenciju', lines, button: { label: 'Popuni', url: `${SITE_URL}/admin` },
  }, await hostAddress())
  if (!sent) await prisma.reportSettings.update({ where: { id: 'main' }, data: { reminderSentOn: null } })
  return sent ? 'sent' : 'failed'
}
