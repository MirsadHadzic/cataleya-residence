import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildSegments, findGaps, findOverlaps } from '@/lib/ledger'

const base = {
  today: '2027-01-10',
  trackFrom: '2027-01-01',
  stays: [{ id: 'booking', from: '2027-01-03', to: '2027-01-05' }],
  blocks: [{ id: 'painting', from: '2027-01-06', to: '2027-01-07' }],
  emptyNights: new Set(['2027-01-01', '2027-01-02']),
}

test('every night has exactly one state', () => {
  const segments = buildSegments({ ...base, from: '2027-01-01', to: '2027-01-12' })
  assert.deepEqual(segments.map((s) => [s.state, s.from, s.to]), [
    ['EMPTY', '2027-01-01', '2027-01-03'],
    ['RESERVED', '2027-01-03', '2027-01-05'],
    ['OPEN', '2027-01-05', '2027-01-06'],
    ['BLOCKED', '2027-01-06', '2027-01-07'],
    ['OPEN', '2027-01-07', '2027-01-10'],
    // Tonight is not over yet, so nobody has to fill it in.
    ['FREE', '2027-01-10', '2027-01-11'],
    ['FREE', '2027-01-11', '2027-01-12'],
  ])
})

test('gaps are the passed nights that nobody filled in', () => {
  assert.deepEqual(findGaps(base), [
    { from: '2027-01-05', to: '2027-01-06' },
    { from: '2027-01-07', to: '2027-01-10' },
  ])
  assert.deepEqual(findGaps({ ...base, today: '2027-01-01' }), [])
  assert.deepEqual(findGaps({ ...base, trackFrom: '2027-01-09' }), [{ from: '2027-01-09', to: '2027-01-10' }])
})

test('a reservation wins over an old "not reserved" mark', () => {
  const [segment] = buildSegments({
    ...base, from: '2027-01-03', to: '2027-01-04', emptyNights: new Set(['2027-01-03']),
  })
  assert.equal(segment.state, 'RESERVED')
})

test('two stays one after another stay two blocks, and are not an overlap', () => {
  const stays = [
    { id: 'a', apartmentId: '1', from: '2027-01-03', to: '2027-01-05' },
    { id: 'b', apartmentId: '1', from: '2027-01-05', to: '2027-01-08' },
    { id: 'c', apartmentId: '2', from: '2027-01-04', to: '2027-01-06' },
    { id: 'd', apartmentId: '1', from: '2027-01-07', to: '2027-01-09' },
  ]
  assert.equal(buildSegments({ ...base, blocks: [], stays: stays.slice(0, 2), from: '2027-01-03', to: '2027-01-08' }).length, 2)
  assert.deepEqual(findOverlaps(stays).map(([a, b]) => [a.id, b.id]), [['b', 'd']])
})
