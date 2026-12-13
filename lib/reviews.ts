// lib/reviews.ts
// Real rating from the Google Business Profile "Cataleya Residence Sarajevo".
// Update the numbers when they change on Google (checked: 11 Dec 2026).
// Never add made-up reviews here: show only what guests actually wrote.

import { LINKS } from '@/lib/site'

export const GOOGLE_REVIEWS = {
  rating: 5.0,
  count: 39,
  checked: '2026-12-11',
  url: LINKS.googleMaps,
  // Topics Google lists most often in the reviews.
  themes: ['Cleanliness', 'Comfort', 'Kind hosts', 'Supermarket in the building'],
}
