// lib/outlook.ts
// The next weeks: what is already booked and which nights are still free. Pure logic.
import { addDays, eachNight, nightsOf } from '@/lib/dates'
import type { Range } from '@/lib/ledger'

export interface OutlookStay extends Range {
  apartmentId: string
  bookedOn: string | null
  /** EUR; null when it is not known yet */
  total: number | null
}

export interface OutlookInput {
  today: string
  /** How many nights from tonight */
  days: number
  apartmentIds: string[]
  /** Confirmed stays; past ones are ignored */
  stays: OutlookStay[]
  blocks: (Range & { apartmentId: string })[]
}

export interface FreeRange extends Range {
  apartmentId: string
  nights: number
  /** One or two free nights between two guests: hard to sell on their own */
  orphan: boolean
}

export interface Outlook {
  nights: number
  available: number
  occupancy: number
  revenue: number
  free: FreeRange[]
  /** Nights and revenue that were booked in the last seven days */
  lastWeek: { stays: number; nights: number; revenue: number }
}

const ORPHAN_NIGHTS = 2

export function buildOutlook(input: OutlookInput): Outlook {
  const { today, days } = input
  const end = addDays(today, days)
  const apartments = new Set(input.apartmentIds)
  const stays = input.stays.filter((stay) => apartments.has(stay.apartmentId) && stay.to > today)
  const covers = (range: Range, night: string) => range.from <= night && night < range.to

  let nights = 0
  let blocked = 0
  let revenue = 0
  const free: FreeRange[] = []

  for (const apartmentId of input.apartmentIds) {
    const own = stays.filter((stay) => stay.apartmentId === apartmentId)
    const blocks = input.blocks.filter((block) => block.apartmentId === apartmentId)
    let open: FreeRange | null = null
    const close = (night: string, guest: boolean) => {
      if (!open) return
      open.to = night
      open.nights = nightsOf(open.from, night)
      open.orphan = guest && open.orphan && open.nights <= ORPHAN_NIGHTS
      free.push(open)
      open = null
    }
    for (const night of eachNight(today, end)) {
      const stay = own.find((s) => covers(s, night))
      if (stay) {
        close(night, true)
        nights += 1
        if (stay.total !== null) revenue += stay.total / nightsOf(stay.from, stay.to)
      } else if (blocks.some((block) => covers(block, night))) {
        close(night, false)
        blocked += 1
      } else if (!open) {
        // `orphan` holds here whether a guest leaves on this day; close() checks the other side.
        const afterGuest = own.some((s) => s.to === night)
        open = { apartmentId, from: night, to: night, nights: 0, orphan: afterGuest }
      }
    }
    close(end, own.some((stay) => stay.from === end))
  }

  const available = days * apartments.size - blocked
  const recent = stays.filter((stay) => stay.bookedOn && stay.bookedOn > addDays(today, -7) && stay.bookedOn <= today)
  return {
    nights,
    available,
    occupancy: available ? nights / available : 0,
    revenue,
    free: free.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0)),
    lastWeek: {
      stays: recent.length,
      nights: recent.reduce((sum, stay) => sum + nightsOf(stay.from, stay.to), 0),
      revenue: recent.reduce((sum, stay) => sum + (stay.total ?? 0), 0),
    },
  }
}
