// lib/apartmentLayouts.ts
// Room-by-room layout and beds for each apartment, keyed by slug.
// Checked against the Booking.com listings on 11 December 2026.
// Size, bedrooms, bathrooms and the guest limit stay in the database (Admin -> Apartmani).

export type BedKind = 'king' | 'double' | 'single' | 'sofa'

export interface Bed {
  kind: BedKind
  count: number
}

export interface Room {
  kind: 'bedroom' | 'living' | 'kitchen' | 'bathroom' | 'outdoor'
  /** Message key in messages/*.json under "layout": room_<name>. */
  name: 'bedroom' | 'bedroomN' | 'living' | 'kitchen' | 'kitchenette' | 'bathroom' | 'patio'
  /** Number for "Bedroom 1", "Bedroom 2". */
  n?: number
  beds?: Bed[]
  /** Message key under "layout": note_<note>. */
  note?: string
}

export interface ApartmentLayout {
  rooms: Room[]
  /** Message key under "layout": floor_<floor>, e.g. "first". */
  floor?: string
  /** Optional drawn floor plan, e.g. '/images/apartments/cataleya-3/floor-plan.png'. */
  floorPlan?: { src: string; alt: string }
  /** Optional link to a 360° tour (Matterport, Kuula, ...). */
  tourUrl?: string
}

/** How many people one bed sleeps. */
export const BED_SLEEPS: Record<BedKind, number> = { king: 2, double: 2, single: 1, sofa: 1 }

export const APARTMENT_LAYOUTS: Record<string, ApartmentLayout> = {
  // Cataleya 1
  'president-suite': {
    rooms: [
      { kind: 'bedroom', name: 'bedroom', beds: [{ kind: 'king', count: 1 }], note: 'c1Bedroom' },
      { kind: 'living', name: 'living', beds: [{ kind: 'sofa', count: 2 }], note: 'c1Living' },
      { kind: 'kitchen', name: 'kitchenette', note: 'c1Kitchen' },
      { kind: 'bathroom', name: 'bathroom', note: 'c1Bathroom' },
      { kind: 'outdoor', name: 'patio', note: 'c1Patio' },
    ],
  },
  // Cataleya 2
  'maison-noire': {
    floor: 'first',
    rooms: [
      { kind: 'bedroom', name: 'bedroom', beds: [{ kind: 'king', count: 1 }] },
      { kind: 'living', name: 'living', beds: [{ kind: 'sofa', count: 2 }], note: 'c2Living' },
      { kind: 'kitchen', name: 'kitchenette', note: 'c2Kitchen' },
      { kind: 'bathroom', name: 'bathroom', note: 'c2Bathroom' },
    ],
  },
  // Cataleya 3
  'lumiere-apartment': {
    floor: 'upperStairs',
    rooms: [
      { kind: 'bedroom', name: 'bedroomN', n: 1, beds: [{ kind: 'king', count: 1 }] },
      { kind: 'bedroom', name: 'bedroomN', n: 2, beds: [{ kind: 'king', count: 1 }] },
      { kind: 'living', name: 'living', beds: [{ kind: 'sofa', count: 2 }], note: 'c3Living' },
      { kind: 'kitchen', name: 'kitchen', note: 'c3Kitchen' },
      { kind: 'bathroom', name: 'bathroom', note: 'c3Bathroom' },
    ],
  },
}

export function getLayout(slug: string): ApartmentLayout | null {
  return APARTMENT_LAYOUTS[slug] ?? null
}

/** Total number of beds, counting each sofa bed as one bed. */
export function countBeds(layout: ApartmentLayout | null): number | null {
  if (!layout) return null
  return layout.rooms.reduce((sum, room) => sum + (room.beds ?? []).reduce((s, b) => s + b.count, 0), 0)
}

/** How many people the beds in a room sleep. */
export function roomSleeps(room: Room): number {
  return (room.beds ?? []).reduce((sum, b) => sum + b.count * BED_SLEEPS[b.kind], 0)
}
