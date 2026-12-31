'use server'

import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { getTranslations } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import { revalidatePublicPages } from '@/lib/revalidate'
import { sendBookingNotification, sendBookingRequestReceived } from '@/lib/email'
import { checkAvailability, parseDateInput, validateStayDates } from '@/lib/availability'
import { SITE_URL } from '@/lib/site'
import { readVisitFields } from '@/lib/visitSource'

type T = (key: string, values?: Record<string, string | number>) => string

// Guest-facing messages are in the language of the page the form was sent from.
function bookingSchema(t: T) {
  return z.object({
    apartmentId: z.string().min(1, t('errors.apartment')),
    name: z.string().trim().min(2, t('errors.name')),
    email: z.string().trim().min(1, t('errors.emailRequired')).email(t('errors.emailInvalid')),
    phone: z.string().trim().min(6, t('errors.phone')),
    checkIn: z.string().min(1, t('errors.checkIn')),
    checkOut: z.string().min(1, t('errors.checkOut')),
    guests: z.coerce.number().min(1, t('errors.guests')).max(20),
    message: z.string().trim().max(2000, t('errors.messageLong')).optional(),
  })
}

export type BookingFormState = {
  success: boolean
  message: string
  code?: 'UNAVAILABLE'
  errors?: Record<string, string[]>
}

export async function submitBookingInquiry(
  _prevState: BookingFormState,
  formData: FormData
): Promise<BookingFormState> {
  const requested = String(formData.get('locale') ?? '')
  const locale = (routing.locales as readonly string[]).includes(requested) ? requested : routing.defaultLocale
  const t: T = await getTranslations({ locale, namespace: 'booking' })

  const raw = {
    apartmentId: String(formData.get('apartmentId') ?? ''),
    name: String(formData.get('name') ?? ''),
    email: String(formData.get('email') ?? ''),
    phone: String(formData.get('phone') ?? ''),
    checkIn: String(formData.get('checkIn') ?? ''),
    checkOut: String(formData.get('checkOut') ?? ''),
    guests: String(formData.get('guests') ?? ''),
    message: String(formData.get('message') ?? '') || undefined,
  }

  const validated = bookingSchema(t).safeParse(raw)
  if (!validated.success) {
    return {
      success: false,
      message: t('errors.checkFields'),
      errors: validated.error.flatten().fieldErrors,
    }
  }

  const { apartmentId, name, email, phone, checkIn, checkOut, guests, message } = validated.data

  const checkInDate = parseDateInput(checkIn)
  const checkOutDate = parseDateInput(checkOut)

  const dateCheck = validateStayDates(checkInDate, checkOutDate)
  if (!dateCheck.ok) {
    const past = dateCheck.message.includes('past')
    const text = past ? t('errors.checkInPast') : t('errors.checkOutAfter')
    return {
      success: false,
      message: text,
      errors: { [past ? 'checkIn' : 'checkOut']: [text] },
    }
  }

  try {
    const apartment = await prisma.apartment.findUnique({
      where: { id: apartmentId },
      select: { id: true, name: true, maxGuests: true, slug: true },
    })

    if (!apartment) {
      return { success: false, message: t('errors.notFound') }
    }

    if (guests > apartment.maxGuests) {
      return {
        success: false,
        message: t('errors.tooMany', { count: apartment.maxGuests }),
        errors: { guests: [`The maximum is ${apartment.maxGuests} guests.`] },
      }
    }

    // Only confirmed bookings and blocked dates stop new requests; pending requests do not hold dates
    const avail = await checkAvailability(apartmentId, checkInDate, checkOutDate, {
      includePending: false,
    })
    if (!avail.available) {
      // The calendar may have been out of date: refresh it for the next visitor.
      revalidatePublicPages()
      return {
        success: false,
        code: 'UNAVAILABLE',
        message: t('errors.unavailable'),
        errors: {
          checkIn: ['These dates overlap with an existing booking.'],
          checkOut: ['Please choose other dates.'],
        },
      }
    }

    const settings = await prisma.siteSettings.findFirst({ select: { bookingEmail: true } })
    const bookingEmail = settings?.bookingEmail || process.env.BOOKING_EMAIL

    // Inquiry only — booking is created when admin confirms / converts
    await prisma.bookingInquiry.create({
      data: {
        apartmentId,
        name,
        email,
        phone,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        guests,
        message: message || null,
        status: 'PENDING',
        locale,
        ...readVisitFields(formData, new URL(SITE_URL).hostname),
      },
    })

    revalidatePath('/admin/inquiries')
    revalidatePath('/admin')

    const emailData = {
      apartmentName: apartment.name,
      checkIn: checkInDate,
      checkOut: checkOutDate,
      guests,
      name,
      email,
      phone,
      message: message || null,
    }
    const [adminEmail] = await Promise.all([
      sendBookingNotification(emailData, bookingEmail),
      sendBookingRequestReceived(emailData, bookingEmail),
    ])

    // The request is saved either way; only warn the guest if we (the hosts) weren't notified.
    // A failed guest confirmation is already logged by sendEmail.
    const emailWarning = !adminEmail.sent
      ? ` ${t('notNotified')}`
      : ''

    return {
      success: true,
      message: `${t('thanks', { name })}${emailWarning}`,
    }
  } catch (error) {
    console.error('Booking error:', error)
    return {
      success: false,
      message: t('errors.generic'),
    }
  }
}
