// lib/locationGuide.ts
// Places for the "Getting here" map, "Nearby" picks and the Sarajevo guide.
// Coordinates and routes: © OpenStreetMap contributors (Nominatim and OSRM, 11 December 2026).
// Times are without traffic; ranges allow for it. Names and descriptions are in messages/*.json.
import { ADDRESS } from '@/lib/site'

export const APARTMENT_POSITION: [number, number] = [ADDRESS.latitude, ADDRESS.longitude]

export interface Destination {
  /** Message keys location.<id> and location.<id>Note */
  id: 'train' | 'tram' | 'airport' | 'vrelo' | 'tunnel' | 'bascarsija'
  mode: 'walk' | 'drive'
  /** Minutes; a range for driving, e.g. [5, 8]. */
  minutes: [number, number]
  position: [number, number]
  /** Simplified route from the apartments, [lat, lng] pairs. */
  route: [number, number][]
}

export const DESTINATIONS: Destination[] = [
  {
    id: 'train',
    mode: 'walk',
    minutes: [7, 7],
    position: [43.83617, 18.3006],
    route: [[43.83629, 18.2991], [43.83664, 18.29866], [43.83562, 18.29768], [43.83504, 18.29779], [43.83588, 18.30037], [43.83613, 18.30063]],
  },
  {
    id: 'tram',
    mode: 'walk',
    minutes: [20, 20],
    position: [43.8308, 18.30896],
    route: [[43.83629, 18.2991], [43.83664, 18.29866], [43.83562, 18.29768], [43.83453, 18.29793], [43.83407, 18.29848], [43.83354, 18.29979], [43.83221, 18.30163], [43.83214, 18.30212], [43.83266, 18.30444], [43.83223, 18.30467], [43.83267, 18.30666], [43.83142, 18.30791], [43.8313, 18.3085], [43.83081, 18.30897]],
  },
  {
    id: 'airport',
    mode: 'drive',
    minutes: [5, 8],
    position: [43.82536, 18.33315],
    route: [[43.83629, 18.2991], [43.83664, 18.29866], [43.83587, 18.29806], [43.83575, 18.29755], [43.83527, 18.29773], [43.83685, 18.30215], [43.83687, 18.30364], [43.83646, 18.30495], [43.83414, 18.30942], [43.83396, 18.30939], [43.83287, 18.30729], [43.83225, 18.30846], [43.83182, 18.30861], [43.83169, 18.30887], [43.83179, 18.30921], [43.83221, 18.30933], [43.83374, 18.31211], [43.83224, 18.31665], [43.83215, 18.3194], [43.83241, 18.32148], [43.83213, 18.32335], [43.83087, 18.3273], [43.83083, 18.33019], [43.82625, 18.33042], [43.82614, 18.33057]],
  },
  {
    id: 'vrelo',
    mode: 'drive',
    minutes: [6, 10],
    position: [43.82199, 18.26942],
    route: [[43.83629, 18.2991], [43.83609, 18.29909], [43.83585, 18.29869], [43.83432, 18.29442], [43.83344, 18.29112], [43.83318, 18.28102], [43.83333, 18.27407], [43.83197, 18.27378], [43.83149, 18.27425], [43.83067, 18.27349], [43.8257, 18.27034], [43.82485, 18.26888], [43.82275, 18.26771]],
  },
  {
    id: 'tunnel',
    mode: 'drive',
    minutes: [8, 12],
    position: [43.81982, 18.33735],
    route: [[43.83629, 18.2991], [43.83664, 18.29866], [43.83587, 18.29806], [43.83575, 18.29755], [43.83527, 18.29773], [43.83673, 18.30156], [43.83689, 18.30338], [43.83646, 18.30495], [43.83426, 18.30928], [43.83396, 18.30939], [43.83287, 18.30729], [43.83225, 18.30846], [43.83174, 18.30872], [43.83165, 18.3093], [43.83117, 18.31026], [43.82891, 18.3138], [43.82403, 18.31924], [43.82419, 18.32028], [43.82327, 18.32232], [43.82281, 18.32421], [43.82257, 18.32449], [43.82175, 18.32467], [43.82131, 18.32501], [43.82173, 18.32635], [43.82206, 18.32923], [43.82188, 18.3325], [43.82148, 18.33375], [43.81973, 18.33725]],
  },
  {
    id: 'bascarsija',
    mode: 'drive',
    minutes: [20, 30],
    position: [43.8591, 18.43095],
    route: [[43.83629, 18.2991], [43.83664, 18.29866], [43.83587, 18.29806], [43.83575, 18.29755], [43.83527, 18.29773], [43.83673, 18.30156], [43.83691, 18.30317], [43.83658, 18.30469], [43.83472, 18.30817], [43.83438, 18.30921], [43.83423, 18.31039], [43.83432, 18.31428], [43.83482, 18.31532], [43.83713, 18.31707], [43.84122, 18.32281], [43.84193, 18.32476], [43.84347, 18.33196], [43.84385, 18.33502], [43.84484, 18.3388], [43.84987, 18.37267], [43.85148, 18.37889], [43.85185, 18.38183], [43.85356, 18.39095], [43.85529, 18.39647], [43.85581, 18.41159], [43.85642, 18.41389], [43.85677, 18.4249], [43.85907, 18.43391], [43.85949, 18.4332], [43.85971, 18.43205], [43.85924, 18.43203]],
  },
]

/** Google Maps directions from the apartments to a point. */
export function directionsUrl(to: [number, number], mode: 'walk' | 'drive'): string {
  const [lat, lng] = APARTMENT_POSITION
  return `https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${to[0]},${to[1]}&travelmode=${mode === 'walk' ? 'walking' : 'driving'}`
}

/** Google Maps directions to the apartments from wherever the guest is. */
export const DIRECTIONS_TO_US = `https://www.google.com/maps/dir/?api=1&destination=${APARTMENT_POSITION[0]},${APARTMENT_POSITION[1]}`

export interface NearbyPlace {
  /** Message key nearby.<id> for the description */
  id: string
  /** Proper name; null when the name itself is translated (nearby.<id>Name) */
  name: string | null
  category: 'food' | 'sweets' | 'essentials'
  /** Walking or driving minutes; 0 = in the building */
  mode: 'walk' | 'drive' | 'here'
  minutes: number
  area: string
  /** Google Maps place link */
  maps?: string
}

const placeUrl = (query: string, placeId: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}&query_place_id=${placeId}`

// Picks from the hosts (Brajlović, AEMS, Panna Cotta, Imperial, petrol station, shop) plus
// three popular places close by. Walking times from OpenStreetMap routing.
export const NEARBY: NearbyPlace[] = [
  { id: 'grocery', name: null, category: 'essentials', mode: 'here', minutes: 0, area: 'Barska 2C' },
  { id: 'petrol', name: null, category: 'essentials', mode: 'walk', minutes: 1, area: 'Otes', maps: placeUrl('Petrol, Barska, Ilidža', 'ChIJDdUrVkPKWEcRNJYFVGbnNP8') },
  { id: 'imperial', name: 'Caffe Bar Imperial', category: 'sweets', mode: 'walk', minutes: 5, area: 'Otes', maps: placeUrl('Caffe Bar Imperial, Barska 59', 'ChIJjz9mJyXLWEcR1YiUS4lbUDo') },
  { id: 'brajlovic', name: 'Restoran Brajlović', category: 'food', mode: 'drive', minutes: 4, area: 'Ilidža', maps: placeUrl('Restoran Brajlović, Ilidža', 'ChIJL2beZ2rKWEcRngqxyQ67XLw') },
  { id: 'aems', name: 'Restoran AEMS', category: 'food', mode: 'walk', minutes: 14, area: 'Ilidža', maps: placeUrl('Restoran AEMS, Ilidža', 'ChIJFwvyyEHKWEcR-kG-w7ODs90') },
  { id: 'ilidzanka', name: 'Ćevabdžinica Ilidžanka', category: 'food', mode: 'walk', minutes: 19, area: 'Ilidža', maps: placeUrl('Ćevabdžinica Ilidžanka, Ilidža', 'ChIJQfIUBkDKWEcRufn1jRIRjAE') },
  { id: 'zmajevi', name: 'Braća Zmajevi', category: 'food', mode: 'walk', minutes: 15, area: 'Ilidža', maps: placeUrl('Braća Zmajevi, Ilidža', 'ChIJkzkqeWjKWEcR7fZvFE4vZl0') },
  { id: 'pannaCotta', name: 'Panna Cotta', category: 'sweets', mode: 'walk', minutes: 17, area: 'Ilidža', maps: placeUrl('Panna Cotta, Mala aleja, Ilidža', 'ChIJ0UTts2rKWEcR0VYA21DuQuw') },
  { id: 'zutiKutak', name: 'Žuti kutak', category: 'sweets', mode: 'walk', minutes: 18, area: 'Ilidža', maps: placeUrl('Žuti kutak, Mala aleja, Ilidža', 'ChIJEzzXpGrKWEcRRs_D4nviZWQ') },
]

export interface Sight {
  /** Message keys sarajevo.<id>Title, <id>Text, <id>Time */
  id: 'vrelo' | 'bascarsija' | 'bridge' | 'tunnel' | 'trebevic' | 'bjelasnica'
  maps: string
}

const searchUrl = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`

export const SIGHTS: Sight[] = [
  { id: 'vrelo', maps: searchUrl('Vrelo Bosne, Ilidža') },
  { id: 'bascarsija', maps: searchUrl('Baščaršija, Sarajevo') },
  { id: 'bridge', maps: searchUrl('Latinska ćuprija, Sarajevo') },
  { id: 'tunnel', maps: searchUrl('Tunel spasa, Sarajevo') },
  { id: 'trebevic', maps: searchUrl('Trebević žičara, Sarajevo') },
  { id: 'bjelasnica', maps: searchUrl('Bjelašnica, Bosnia and Herzegovina') },
]

/** Question keys in messages "faq": <id>Q and <id>A */
export const FAQ_IDS = ['checkin', 'parking', 'airport', 'transport', 'shop', 'kids', 'rules', 'payment', 'registration', 'laundry'] as const
