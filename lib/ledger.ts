// lib/ledger.ts
// Daily record: what happened in every apartment on every night. Pure logic, no database.
//
// A night is reserved (a stay covers it), blocked by the host, confirmed as empty by the
// host, or still open. Open nights that have passed are the gaps the host has to fill in.
import { addDays, eachNight } from '@/lib/dates'

export interface Range {
  /** First night (arrival day) */
  from: string
  /** Departure day, not included */
  to: string
}

export type NightState =
  | 'RESERVED'
  | 'BLOCKED'
  | 'EMPTY' // the host confirmed there was no guest
  | 'OPEN' // passed and nobody said what happened
  | 'FREE' // tonight or later, or before the record started

export interface Segment<Stay extends Range, Block extends Range> extends Range {
  state: NightState
  stay?: Stay
  block?: Block
}

export interface LedgerInput<Stay extends Range, Block extends Range> {
  /** Days shown: [from, to) */
  from: string
  to: string
  today: string
  /** First night of the daily record; earlier nights never count as gaps. */
  trackFrom: string
  /** Confirmed stays and host blocks of one apartment */
  stays: Stay[]
  blocks: Block[]
  /** Nights the host confirmed as empty */
  emptyNights: ReadonlySet<string>
}

const covers = (range: Range, night: string) => range.from <= night && night < range.to

/** One apartment as a list of blocks for the calendar: equal neighbours are joined. */
export function buildSegments<Stay extends Range, Block extends Range>(
  input: LedgerInput<Stay, Block>
): Segment<Stay, Block>[] {
  const segments: Segment<Stay, Block>[] = []
  for (const night of eachNight(input.from, input.to)) {
    const stay = input.stays.find((s) => covers(s, night))
    const block = stay ? undefined : input.blocks.find((b) => covers(b, night))
    const state: NightState = stay
      ? 'RESERVED'
      : block
        ? 'BLOCKED'
        : input.emptyNights.has(night)
          ? 'EMPTY'
          : night >= input.trackFrom && night < input.today
            ? 'OPEN'
            : 'FREE'
    const last = segments.at(-1)
    // Free nights stay separate so that each one can be tapped.
    const joins = last && state !== 'FREE' && last.state === state && last.stay === stay && last.block === block
    if (joins) last.to = addDays(night, 1)
    else segments.push({ state, from: night, to: addDays(night, 1), stay, block })
  }
  return segments
}

/** Single nights joined into ranges. */
export function toRanges(nights: string[]): Range[] {
  const ranges: Range[] = []
  for (const night of [...nights].sort()) {
    const last = ranges.at(-1)
    if (last && last.to === night) last.to = addDays(night, 1)
    else if (!last || last.to < night) ranges.push({ from: night, to: addDays(night, 1) })
  }
  return ranges
}

/** Nights nobody has filled in yet, joined into ranges. */
export function findGaps<Stay extends Range, Block extends Range>(
  input: Omit<LedgerInput<Stay, Block>, 'from' | 'to'>
): Range[] {
  if (input.trackFrom >= input.today) return []
  return buildSegments({ ...input, from: input.trackFrom, to: input.today })
    .filter((segment) => segment.state === 'OPEN')
    .map(({ from, to }) => ({ from, to }))
}

/** Pairs of stays in the same apartment that share at least one night. */
export function findOverlaps<Stay extends Range & { apartmentId: string }>(stays: Stay[]): [Stay, Stay][] {
  const sorted = [...stays].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))
  const pairs: [Stay, Stay][] = []
  sorted.forEach((a, index) => {
    for (const b of sorted.slice(index + 1)) {
      if (b.from >= a.to) break
      if (a.apartmentId === b.apartmentId) pairs.push([a, b])
    }
  })
  return pairs
}
