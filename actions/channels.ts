// actions/channels.ts
// Connecting booking platforms, reading their calendars and reports. Only for the owner.
'use server'

import { revalidatePath } from 'next/cache'
import type { ActionResult } from '@/actions/record'
import { verifyAdminSession } from '@/lib/auth'
import { runCalendarSync } from '@/lib/calendarJob'
import { openFeed, saveImportUrl } from '@/lib/calendarSync'
import { countBookings } from '@/lib/dates'
import type { Cell } from '@/lib/platformReport'
import { RecordError } from '@/lib/record'
import { previewImport, saveImport, type ImportRequest } from '@/lib/reportImport'
import { revalidatePublicPages } from '@/lib/revalidate'

async function run<T>(work: () => Promise<{ message: string; value: T }>): Promise<ActionResult<T>> {
  await verifyAdminSession()
  try {
    const { message, value } = await work()
    revalidatePath('/admin', 'layout')
    return { ok: true, message, value }
  } catch (error) {
    if (error instanceof RecordError) return { ok: false, message: error.message }
    console.error('[channels]', error)
    return { ok: false, message: 'Nije uspjelo. Pokušajte ponovo za minutu.' }
  }
}

export async function connectPlatform(apartmentId: string, channel: string): Promise<ActionResult> {
  return run(async () => {
    await openFeed(apartmentId, channel)
    return { message: 'Platforma je dodana. Sada povežite oba linka.', value: undefined }
  })
}

/** Saves the platform's link and reads it right away, so the host sees that it works. */
export async function savePlatformLink(feedId: string, address: string): Promise<ActionResult> {
  return run(async () => {
    const feed = await saveImportUrl(feedId, address, 'ADMIN')
    if (!feed.importUrl) return { message: 'Veza je prekinuta. Upisane rezervacije ostaju.', value: undefined }
    const [result] = (await runCalendarSync({ olderThanMinutes: 0 })).filter((r) => r.feedId === feedId)
    if (result && !result.ok) throw new RecordError(result.error ?? 'Kalendar se ne može pročitati.')
    return { message: 'Povezano. Rezervacije s platforme ulaze same.', value: undefined }
  })
}

export async function refreshCalendars(): Promise<ActionResult> {
  return run(async () => {
    const results = await runCalendarSync({ olderThanMinutes: 0.5 })
    const failed = results.filter((result) => !result.ok).length
    if (failed > 0) throw new RecordError(`Nije pročitano kalendara: ${failed}. Pogledajte crvenu poruku kod platforme.`)
    return { message: results.length ? 'Svi kalendari su osvježeni.' : 'Kalendari su već svježi.', value: undefined }
  })
}

const MAX_CELLS = 200_000

function checkSize(rows: Cell[][]) {
  if (!Array.isArray(rows) || rows.reduce((sum, row) => sum + (Array.isArray(row) ? row.length : MAX_CELLS), 0) > MAX_CELLS) {
    throw new RecordError('Fajl je prevelik. Preuzmite izvještaj za kraći period.')
  }
}

export async function previewReport(request: ImportRequest) {
  return run(async () => {
    checkSize(request.rows)
    return { message: '', value: await previewImport(request) }
  })
}

export async function importReport(request: ImportRequest) {
  return run(async () => {
    checkSize(request.rows)
    const { filled, added, cancelled, plan, problems } = await saveImport(request)
    revalidatePublicPages()
    return {
      message: `Dopunjeno: ${countBookings(filled)}. Dodano: ${countBookings(added)}. Otkazano: ${countBookings(cancelled)}.`,
      value: { filled, added, cancelled, notInReport: plan.notInReport, problems },
    }
  })
}
