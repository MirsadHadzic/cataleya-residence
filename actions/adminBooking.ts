// actions/adminBooking.ts
// Season prices. Reservations and the daily record are in actions/record.ts.
'use server'

import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { revalidatePublicPages } from '@/lib/revalidate'
import { verifyAdminSession } from '@/lib/auth'
import { parseDateInput } from '@/lib/availability'

const seasonSchema = z.object({
  apartmentId:   z.string().min(1, 'Odaberite apartman.'),
  label:         z.string().min(1, 'Naziv je obavezan.'),
  startDate:     z.string().min(1, 'Datum početka je obavezan.'),
  endDate:       z.string().min(1, 'Datum završetka je obavezan.'),
  pricePerNight: z.coerce.number().min(1, 'Cijena mora biti najmanje 1.'),
})

export type SeasonState = {
  success: boolean
  message: string
  errors?: Record<string, string[]>
}

export async function createSeasonPrice(
  _prev: SeasonState,
  formData: FormData
): Promise<SeasonState> {
  await verifyAdminSession()

  const raw = Object.fromEntries(formData.entries())
  const validated = seasonSchema.safeParse(raw)

  if (!validated.success) {
    return {
      success: false,
      message: 'Ispravite unesene podatke.',
      errors: validated.error.flatten().fieldErrors,
    }
  }

  const { apartmentId, label, startDate, endDate, pricePerNight } = validated.data
  const start = parseDateInput(startDate)
  const end   = parseDateInput(endDate)

  if (start >= end) {
    return { success: false, message: 'Datum završetka mora biti nakon datuma početka.' }
  }

  await prisma.seasonPrice.create({
    data: { apartmentId, label, startDate: start, endDate: end, pricePerNight },
  })

  revalidatePath('/admin/pricing')
  revalidatePublicPages()
  return { success: true, message: 'Sezona je uspješno kreirana.' }
}

export async function updateSeasonPrice(
  id: string,
  _prev: SeasonState,
  formData: FormData
): Promise<SeasonState> {
  await verifyAdminSession()

  const raw = Object.fromEntries(formData.entries())
  const validated = seasonSchema.safeParse(raw)

  if (!validated.success) {
    return {
      success: false,
      message: 'Ispravite unesene podatke.',
      errors: validated.error.flatten().fieldErrors,
    }
  }

  const { apartmentId, label, startDate, endDate, pricePerNight } = validated.data

  if (parseDateInput(startDate) >= parseDateInput(endDate)) {
    return { success: false, message: 'Datum završetka mora biti nakon datuma početka.' }
  }

  await prisma.seasonPrice.update({
    where: { id },
    data: {
      apartmentId, label,
      startDate: parseDateInput(startDate),
      endDate: parseDateInput(endDate),
      pricePerNight,
    },
  })

  revalidatePath('/admin/pricing')
  revalidatePublicPages()
  return { success: true, message: 'Sezona je ažurirana.' }
}

export async function deleteSeasonPrice(id: string): Promise<void> {
  await verifyAdminSession()
  await prisma.seasonPrice.delete({ where: { id } })
  revalidatePath('/admin/pricing')
  revalidatePublicPages()
}
