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
  name: string
  beds?: Bed[]
  note?: string
}

export interface ApartmentLayout {
  rooms: Room[]
  /** Shown next to the size, e.g. "First floor". */
  floor?: string
  /** Optional drawn floor plan, e.g. '/images/apartments/cataleya-3/floor-plan.png'. */
  floorPlan?: { src: string; alt: string }
  /** Optional link to a 360° tour (Matterport, Kuula, ...). */
  tourUrl?: string
}

export const BED_INFO: Record<BedKind, { label: string; plural: string; sleeps: number }> = {
  king: { label: 'king-size bed', plural: 'king-size beds', sleeps: 2 },
  double: { label: 'double bed', plural: 'double beds', sleeps: 2 },
  single: { label: 'single bed', plural: 'single beds', sleeps: 1 },
  sofa: { label: 'sofa bed', plural: 'sofa beds', sleeps: 1 },
}

export const APARTMENT_LAYOUTS: Record<string, ApartmentLayout> = {
  // Cataleya 1
  'president-suite': {
    rooms: [
      { kind: 'bedroom', name: 'Bedroom', beds: [{ kind: 'king', count: 1 }], note: 'Extra-long bed, wardrobe' },
      { kind: 'living', name: 'Living room', beds: [{ kind: 'sofa', count: 2 }], note: 'Dining table, work desk, TV' },
      { kind: 'kitchen', name: 'Kitchenette', note: 'Stovetop, coffee machine, kettle, fridge' },
      { kind: 'bathroom', name: 'Bathroom', note: 'Shower, plus a second toilet' },
      { kind: 'outdoor', name: 'Patio', note: 'Garden and mountain view' },
    ],
  },
  // Cataleya 2
  'maison-noire': {
    floor: 'First floor',
    rooms: [
      { kind: 'bedroom', name: 'Bedroom', beds: [{ kind: 'king', count: 1 }] },
      { kind: 'living', name: 'Living room', beds: [{ kind: 'sofa', count: 2 }], note: 'Work desk, TV with streaming' },
      { kind: 'kitchen', name: 'Kitchenette', note: 'Oven, stovetop, microwave, breakfast bar' },
      { kind: 'bathroom', name: 'Bathroom', note: 'Spa bath and shower' },
    ],
  },
  // Cataleya 3
  'lumiere-apartment': {
    floor: 'Upper floor, stairs only',
    rooms: [
      { kind: 'bedroom', name: 'Bedroom 1', beds: [{ kind: 'king', count: 1 }] },
      { kind: 'bedroom', name: 'Bedroom 2', beds: [{ kind: 'king', count: 1 }] },
      { kind: 'living', name: 'Living room', beds: [{ kind: 'sofa', count: 2 }], note: 'Flat-screen TV, seating area' },
      { kind: 'kitchen', name: 'Kitchen', note: 'Dishwasher, microwave, washing machine' },
      { kind: 'bathroom', name: 'Bathroom', note: 'Shower, bathrobes, hairdryer' },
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

/** "1 king-size bed", "2 sofa beds" */
export function bedText(bed: Bed): string {
  const info = BED_INFO[bed.kind]
  return `${bed.count} ${bed.count === 1 ? info.label : info.plural}`
}

/** How many people the beds in a room sleep. */
export function roomSleeps(room: Room): number {
  return (room.beds ?? []).reduce((sum, b) => sum + b.count * BED_INFO[b.kind].sleeps, 0)
}
