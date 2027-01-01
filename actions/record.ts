// actions/record.ts
// Everything hosts do with reservations and the daily record. The rules are in lib/record.ts;
// here are only the login, the answer in plain words and the refresh of the pages.
'use server'

import { revalidatePath } from 'next/cache'
import { verifyAdminSession, verifyPartnerSession, verifyStaffSession } from '@/lib/auth'
import { runCalendarSync } from '@/lib/calendarJob'
import { todayKey } from '@/lib/dates'
import { sendBookingConfirmation } from '@/lib/email'
import type { Range } from '@/lib/ledger'
import { prisma } from '@/lib/prisma'
import {
  RecordError, addStay, answerClosure, cancelStay, changeStay, closeNights, markEmpty, openNights, saveReportSettings, setPrice,
  unmarkEmpty,
  type Actor, type NewStay, type ReportSettingsInput, type StayChanges,
} from '@/lib/record'
import { revalidatePublicPages } from '@/lib/revalidate'

export type ActionResult<T = unknown> = { ok: true; message: string; value: T } | { ok: false; message: string }

async function run<T>(message: string, work: (actor: Actor) => Promise<T>, verify = verifyStaffSession): Promise<ActionResult<T>> {
  const { role } = await verify()
  try {
    const value = await work(role)
    revalidatePublicPages()
    revalidatePath('/admin', 'layout')
    return { ok: true, message, value }
  } catch (error) {
    if (error instanceof RecordError) return { ok: false, message: error.message }
    console.error('[record]', error)
    return { ok: false, message: 'Nije sačuvano. Provjerite internet i pokušajte ponovo.' }
  }
}

/** A guest may have booked on a platform a minute ago: look before saving, but not for long. */
async function lookAtPlatforms() {
  const patience = new Promise((resolve) => setTimeout(resolve, 6000))
  await Promise.race([runCalendarSync({ olderThanMinutes: 2 }).catch((error) => console.error('[calendar]', error)), patience])
}

export async function saveNewStay(input: NewStay): Promise<ActionResult<{ id: string }>> {
  await verifyStaffSession()
  if (input.from >= todayKey()) await lookAtPlatforms()
  return run('Rezervacija je sačuvana.', async (actor) => ({ id: (await addStay(input, actor)).id }))
}

export async function savePrice(id: string, amount: number, currency: string): Promise<ActionResult> {
  return run('Cijena je sačuvana.', async (actor) => { await setPrice(id, amount, currency, actor) })
}

export async function saveChanges(id: string, changes: StayChanges): Promise<ActionResult> {
  // What counts towards the agreed percentage is part of the settlement.
  const verify = changes.partnerShare === undefined ? verifyStaffSession : verifyPartnerSession
  return run('Promjene su sačuvane.', async (actor) => { await changeStay(id, changes, actor) }, verify)
}

/** `mistake`: it was typed in by mistake, so it does not count as a cancelled guest. */
export async function cancelReservation(id: string, mistake: boolean): Promise<ActionResult> {
  return run(mistake ? 'Pogrešan unos je uklonjen.' : 'Rezervacija je otkazana.', async (actor) => { await cancelStay(id, actor, mistake) })
}

export async function answerQuestion(id: string, ours: boolean): Promise<ActionResult> {
  return run(ours ? 'Zapisano: datume ste zatvorili vi.' : 'Zapisano: to je druga rezervacija.', async (actor) => { await answerClosure(id, ours, actor) })
}

export async function closeDates(apartmentId: string, from: string, to: string, reason: string): Promise<ActionResult> {
  return run('Datumi su zatvoreni.', async (actor) => { await closeNights(apartmentId, { from, to }, reason, actor) }, verifyAdminSession)
}

export async function openDates(id: string): Promise<ActionResult> {
  return run('Datumi su ponovo otvoreni.', async (actor) => { await openNights(id, actor) }, verifyAdminSession)
}

/** Sends the guest a confirmation with dates and the address. */
export async function sendConfirmation(id: string): Promise<ActionResult> {
  return run('Potvrda je poslana gostu.', async () => {
    const booking = await prisma.booking.findUnique({ where: { id }, include: { apartment: { select: { name: true } } } })
    if (!booking?.guestEmail || booking.status !== 'CONFIRMED') throw new RecordError('Upišite prvo email gosta.')
    const settings = await prisma.siteSettings.findFirst({ select: { bookingEmail: true } })
    const { sent, error } = await sendBookingConfirmation({
      apartmentName: booking.apartment.name, checkIn: booking.checkIn, checkOut: booking.checkOut, guests: booking.guests,
      name: booking.guestName || 'guest', email: booking.guestEmail, phone: booking.guestPhone ?? '',
    }, settings?.bookingEmail || process.env.BOOKING_EMAIL)
    if (!sent) throw new RecordError(error ?? 'Email nije poslan.')
  })
}

export type NightRange = Range & { apartmentId: string }
export type MarkedNights = { apartmentId: string; nights: string[] }[]

/** Returns the nights that were added, so that the same call can be taken back. */
export async function markNightsEmpty(ranges: NightRange[]): Promise<ActionResult<MarkedNights>> {
  return run('Zapisano: nije rezervisano.', async (actor) => {
    const marked: MarkedNights = []
    for (const { apartmentId, from, to } of ranges.slice(0, 200)) {
      marked.push({ apartmentId, nights: await markEmpty(apartmentId, { from, to }, actor) })
    }
    return marked
  })
}

export async function undoNightsEmpty(marked: MarkedNights): Promise<ActionResult> {
  return run('Vraćeno.', async (actor) => {
    for (const { apartmentId, nights } of marked) if (nights.length > 0) await unmarkEmpty(apartmentId, nights, actor)
  })
}

/** Only the named fields are saved, whatever else the request carries. */
export async function saveRecordSettings({ trackFrom, reminderOn }: Pick<ReportSettingsInput, 'trackFrom' | 'reminderOn'>): Promise<ActionResult> {
  return run('Postavke su sačuvane.', async (actor) => { await saveReportSettings({ trackFrom, reminderOn }, actor) }, verifyAdminSession)
}

export async function saveRates({ bookingRate, airbnbRate, otherRate, partnerRate, partnerName }: Omit<ReportSettingsInput, 'trackFrom' | 'reminderOn'>): Promise<ActionResult> {
  return run('Procenti su sačuvani.', async (actor) => {
    await saveReportSettings({ bookingRate, airbnbRate, otherRate, partnerRate, partnerName }, actor)
  }, verifyPartnerSession)
}
