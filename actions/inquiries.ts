// actions/inquiries.ts
'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { revalidatePublicPages } from '@/lib/revalidate'
import { verifyAdminSession } from '@/lib/auth'
import { sendBookingConfirmation, sendBookingDeclined } from '@/lib/email'
import { runCalendarSync } from '@/lib/calendarJob'
import { RecordError, confirmRequest } from '@/lib/record'
import { SITE_URL } from '@/lib/site'
import { parseDateInput, resolvePrice } from '@/lib/availability'

export async function updateInquiryStatus(
  id: string,
  status: 'PENDING' | 'CONTACTED' | 'CANCELLED'
): Promise<void> {
  await verifyAdminSession()
  await prisma.bookingInquiry.update({ where: { id }, data: { status } })
  revalidatePath('/admin/inquiries')
}

// Declines a request; optionally tells the guest by email (not for spam or duplicates).
export async function declineInquiry(
  id: string,
  notifyGuest: boolean
): Promise<{ ok: boolean; message: string }> {
  await verifyAdminSession()
  const inq = await prisma.bookingInquiry.findUnique({
    where: { id },
    include: { apartment: { select: { name: true, slug: true } } },
  })
  if (!inq) return { ok: false, message: 'Zahtjev nije pronađen.' }

  await prisma.bookingInquiry.update({ where: { id }, data: { status: 'CANCELLED' } })
  revalidatePath('/admin/inquiries')
  revalidatePath('/admin')

  if (!notifyGuest) return { ok: true, message: 'Zahtjev je otkazan. Gostu nije poslan e-mail.' }

  const settings = await prisma.siteSettings.findFirst({ select: { bookingEmail: true } })
  const result = await sendBookingDeclined({
    apartmentName: inq.apartment.name,
    apartmentUrl: `${SITE_URL}/apartments/${inq.apartment.slug}`,
    checkIn: inq.checkIn,
    checkOut: inq.checkOut,
    guests: inq.guests,
    name: inq.name,
    email: inq.email,
  }, settings?.bookingEmail || process.env.BOOKING_EMAIL)

  return result.sent
    ? { ok: true, message: `Zahtjev je otkazan i gost je obaviješten e-mailom (${inq.email}).` }
    : { ok: false, message: `Zahtjev je otkazan, ali e-mail gostu nije poslan: ${result.error}` }
}

// Removes a request for good. A booking already made from it stays in Rezervacije.
export async function deleteInquiry(id: string): Promise<{ ok: boolean; message: string }> {
  await verifyAdminSession()
  try {
    await prisma.bookingInquiry.delete({ where: { id } })
  } catch {
    return { ok: false, message: 'Zahtjev nije pronađen ili je već obrisan.' }
  }
  revalidatePath('/admin/inquiries')
  revalidatePath('/admin')
  return { ok: true, message: 'Zahtjev je obrisan.' }
}

export async function convertInquiryToBooking(inquiryId: string): Promise<{ ok: boolean; message: string }> {
  await verifyAdminSession()

  const inq = await prisma.bookingInquiry.findUnique({
    where: { id: inquiryId },
    include: { apartment: { select: { name: true, pricePerNight: true } } },
  })
  if (!inq) return { ok: false, message: 'Zahtjev nije pronađen.' }

  const checkIn = parseDateInput(inq.checkIn)
  const checkOut = parseDateInput(inq.checkOut)
  const { pricePerNight } = await resolvePrice(inq.apartmentId, checkIn, inq.apartment.pricePerNight)

  // A guest may have booked the same nights on a platform a minute ago.
  await runCalendarSync({ olderThanMinutes: 2 }).catch((error) => console.error('[calendar]', error))
  try {
    await confirmRequest(inquiryId, pricePerNight)
  } catch (error) {
    if (error instanceof RecordError) return { ok: false, message: error.message }
    throw error
  }

  const settings = await prisma.siteSettings.findFirst({ select: { bookingEmail: true } })
  const emailResult = await sendBookingConfirmation({
    apartmentName: inq.apartment.name,
    checkIn,
    checkOut,
    guests: inq.guests,
    name: inq.name,
    email: inq.email,
    phone: inq.phone ?? '',
    message: inq.message,
  }, settings?.bookingEmail || process.env.BOOKING_EMAIL)

  revalidatePath('/admin', 'layout')
  // The public calendar on the apartment page must show the new booking.
  revalidatePublicPages()
  return {
    ok: true,
    message: emailResult.sent
      ? 'Rezervacija je potvrđena, a gostu je poslana e-mail potvrda.'
      : `Rezervacija je potvrđena, ali e-mail gostu nije poslan: ${emailResult.error}`,
  }
}
