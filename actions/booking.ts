'use server'

import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { sendBookingNotification, sendBookingRequestReceived } from '@/lib/email'
import { checkAvailability, parseDateInput, validateStayDates } from '@/lib/availability'

// Guest-facing messages are in English, the language of the website.
const bookingSchema = z.object({
  apartmentId: z.string().min(1, 'Please choose an apartment.'),
  name: z.string().trim().min(2, 'Please enter your full name.'),
  email: z.string().trim().min(1, 'Please enter your email address.').email('Please enter a valid email address.'),
  phone: z.string().trim().min(6, 'Please enter your phone number with country code.'),
  checkIn: z.string().min(1, 'Please choose a check-in date.'),
  checkOut: z.string().min(1, 'Please choose a check-out date.'),
  guests: z.coerce.number().min(1, 'At least 1 guest is required.').max(20),
  message: z.string().trim().max(2000, 'Please keep the message under 2000 characters.').optional(),
})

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

  const validated = bookingSchema.safeParse(raw)
  if (!validated.success) {
    return {
      success: false,
      message: 'Please check the highlighted fields.',
      errors: validated.error.flatten().fieldErrors,
    }
  }

  const { apartmentId, name, email, phone, checkIn, checkOut, guests, message } = validated.data

  const checkInDate = parseDateInput(checkIn)
  const checkOutDate = parseDateInput(checkOut)

  const dateCheck = validateStayDates(checkInDate, checkOutDate)
  if (!dateCheck.ok) {
    const field = dateCheck.message.includes('past') ? 'checkIn' : 'checkOut'
    return {
      success: false,
      message: dateCheck.message,
      errors: { [field]: [dateCheck.message] },
    }
  }

  try {
    const apartment = await prisma.apartment.findUnique({
      where: { id: apartmentId },
      select: { id: true, name: true, maxGuests: true, slug: true },
    })

    if (!apartment) {
      return { success: false, message: 'This apartment could not be found.' }
    }

    if (guests > apartment.maxGuests) {
      return {
        success: false,
        message: `This apartment sleeps up to ${apartment.maxGuests} guests.`,
        errors: { guests: [`The maximum is ${apartment.maxGuests} guests.`] },
      }
    }

    // Only confirmed bookings and blocked dates stop new requests; pending requests do not hold dates
    const avail = await checkAvailability(apartmentId, checkInDate, checkOutDate, {
      includePending: false,
    })
    if (!avail.available) {
      // The calendar may have been out of date: refresh it for the next visitor.
      revalidatePath(`/apartments/${apartment.slug}`)
      return {
        success: false,
        code: 'UNAVAILABLE',
        message: 'These dates are not available.',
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
      ? ' Your request is saved, but our team was not notified automatically. For a faster reply, please message us on WhatsApp.'
      : ''

    return {
      success: true,
      message: `Thank you, ${name}. We have received your booking request.${emailWarning}`,
    }
  } catch (error) {
    console.error('Booking error:', error)
    return {
      success: false,
      message: 'Something went wrong. Please try again or contact us on WhatsApp.',
    }
  }
}
