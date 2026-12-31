// lib/advice.ts
// "What next": suggestions made from the numbers. Every rule says what it saw and what to do,
// and none of them speaks from a handful of guests. The host always decides.
import { foundLabel, getChannel } from '@/lib/channels'
import { countryName } from '@/lib/countries'
import { addDays, countDays, countNights, dayGenitive, nightsOf, nightsText } from '@/lib/dates'
import { formatMoney, type Currency } from '@/lib/money'
import { buildOutlook, type Outlook, type OutlookInput } from '@/lib/outlook'
import type { Report } from '@/lib/report'

export interface Advice {
  id: 'FREE_SOON' | 'NEARLY_FULL' | 'ORPHANS' | 'WEAK_NIGHTS' | 'LONG_STAYS' | 'BEST_SOURCE' | 'DIRECT_VALUE' | 'CANCELLATIONS' | 'UNKNOWN_SOURCE'
  title: string
  /** The numbers behind it */
  why: string
  /** The step to take */
  todo: string
}

export interface AdviceInput extends Omit<OutlookInput, 'days'> {
  apartmentName: (id: string) => string
  /** The last 90 nights */
  recent: Report
  /** This year, or the last twelve months */
  year: Report
  currency?: Currency
}

const WEEKDAYS = ['ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota', 'nedjelja']
const percent = (value: number) => `${Math.round(value * 100)}%`
const decimal = (value: number) => value.toFixed(1).replace('.', ',')
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** "ponedjeljak, utorak i srijeda" */
export function listText(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} i ${items.at(-1)}`
}

const SOURCE_STEPS: Record<string, string> = {
  GOOGLE: 'Drži Google reklamu uključenom i odgovaraj na recenzije.',
  INSTAGRAM: 'Tu ulaži prvo: objave, priče i reklama.',
  FACEBOOK: 'Tu ulaži prvo: objave i reklama.',
  REFERRAL: 'Zamoli zadovoljne goste da te preporuče i ostave recenziju.',
  PASSING: 'Stavi vidljivu tablu s brojem telefona i sajtom.',
}

export function buildAdvice(input: AdviceInput): Advice[] {
  const { today, recent, year, apartmentName } = input
  const money = (eur: number) => formatMoney(eur, input.currency, { cents: false })
  const look = (from: string, days: number): Outlook => buildOutlook({ ...input, today: from, days })
  const advice: Advice[] = []

  // The next two weeks are still half empty.
  const soon = look(today, 14)
  const freeNights = soon.available - soon.nights
  if (soon.occupancy < 0.7 && freeNights >= 5) {
    const byApartment = input.apartmentIds
      .map((id) => ({ id, nights: soon.free.filter((f) => f.apartmentId === id).reduce((sum, f) => sum + f.nights, 0) }))
      .sort((a, b) => b.nights - a.nights)
    advice.push({
      id: 'FREE_SOON',
      title: `Do ${dayGenitive(addDays(today, 14))} slobodno je još ${countNights(freeNights)}`,
      why: `Popunjeno je ${percent(soon.occupancy)}. Najviše slobodnih ima ${apartmentName(byApartment[0].id)} (${countNights(byApartment[0].nights)}).`,
      todo: 'Objavi slobodne termine na Instagramu i uključi popust za zadnji čas na Bookingu.',
    })
  }

  // A week that is far away and already nearly full can cost more.
  for (let start = addDays(today, 14); start < addDays(today, 180); start = addDays(start, 7)) {
    const week = look(start, 7)
    const left = week.available - week.nights
    if (week.available >= 7 && week.occupancy >= 0.75 && left >= 1) {
      advice.push({
        id: 'NEARLY_FULL',
        title: `Sedmica od ${dayGenitive(start)} je skoro puna`,
        why: `Do nje ima još ${countDays(nightsOf(today, start))}, a prodato je ${week.nights} od ${week.available} noći.`,
        todo: `Digni cijenu preostalih noći za 10 do 15%.`,
      })
      break
    }
  }

  const orphans = look(today, 60).free.filter((free) => free.orphan)
  if (orphans.length > 0) {
    const shown = orphans.slice(0, 3).map((o) => `${apartmentName(o.apartmentId)}: ${nightsText(o.from, o.to)}`)
    advice.push({
      id: 'ORPHANS',
      title: orphans.length === 1 ? 'Jedna kratka rupa između dva gosta' : `Kratkih rupa između gostiju: ${orphans.length}`,
      why: `${shown.join('; ')}${orphans.length > 3 ? ' i druge' : ''}.`,
      todo: 'Ponudi gostu prije ili poslije da produži uz popust.',
    })
  }

  // Nights of the week that stay empty while the others sell.
  if (recent.available >= 120) {
    const weak = recent.byWeekday.filter((day) => day.occupancy <= recent.occupancy - 0.1)
    if (weak.length > 0 && weak.length <= 4) {
      const share = (days: typeof weak) =>
        days.reduce((sum, d) => sum + d.nights, 0) / days.reduce((sum, d) => sum + d.available, 0)
      const others = recent.byWeekday.filter((day) => !weak.includes(day))
      const names = weak.map((day) => WEEKDAYS[day.weekday - 1])
      advice.push({
        id: 'WEAK_NIGHTS',
        title: `${names.length === 1 ? 'Najslabija noć' : 'Najslabije noći'}: ${listText(names)}`,
        why: `Popunjeno ${percent(share(weak))}, a ostale noći ${percent(share(others))} (zadnjih 90 dana).`,
        todo: 'Spusti cijenu samo tim noćima ili ponudi tri noći po nižoj cijeni.',
      })
    }
  }

  // Guests from one country stay clearly longer: worth an ad, at the right moment.
  const country = year.byCountry
    .filter((row) => row.stays >= 5 && row.averageStay >= year.averageStay * 1.2)
    .sort((a, b) => b.averageStay - a.averageStay)[0]
  if (country) {
    advice.push({
      id: 'LONG_STAYS',
      title: `${countryName(country.country)}: gosti ostaju najduže`,
      why: `U prosjeku ${decimal(country.averageStay)} noći, a svi gosti ${decimal(year.averageStay)}.${
        country.leadDays ? ` Rezervišu oko ${countDays(country.leadDays)} unaprijed.` : ''}`,
      todo: country.leadDays
        ? `Reklamu za tu državu pusti bar ${countDays(country.leadDays)} prije praznih termina.`
        : 'Pusti reklamu za tu državu.',
    })
  }

  const best = year.byFound.find((row) => row.stays >= 5 && row.foundVia !== null && row.foundVia in SOURCE_STEPS)
  if (best) {
    advice.push({
      id: 'BEST_SOURCE',
      title: `Najviše direktnih gostiju dovodi ${best.foundVia === 'PASSING' ? 'prolazak pored objekta' : foundLabel(best.foundVia)}`,
      why: `Rezervacija: ${best.stays}, zarada ${money(best.revenue)}.`,
      todo: SOURCE_STEPS[best.foundVia!],
    })
  }

  // What one night leaves: direct compared with Booking.com
  const booking = year.bySource.find((row) => row.channel === 'BOOKING')
  const direct = year.bySource.filter((row) => getChannel(row.channel).kind === 'DIRECT' && row.netPerNight > 0)
  const directNights = direct.reduce((sum, row) => sum + row.nights, 0)
  if (booking && booking.nights >= 20 && directNights >= 20) {
    const perDirect = direct.reduce((sum, row) => sum + row.netPerNight * row.nights, 0) / directNights
    const more = perDirect - booking.netPerNight
    if (more >= 1) {
      advice.push({
        id: 'DIRECT_VALUE',
        title: `Direktna noć ostavlja ${money(more)} više od Bookinga`,
        why: `Direktno ${money(perDirect)}, Booking ${money(booking.netPerNight)} poslije provizije.`,
        todo: 'Zadovoljnom gostu na odlasku daj karticu sa sajtom i brojem za sljedeći dolazak.',
      })
    }
  }

  const risky = year.bySource
    .map((row) => ({ ...row, all: row.stays + row.cancelled }))
    .filter((row) => row.all >= 10 && row.cancelled / row.all >= 0.15)
    .sort((a, b) => b.cancelled / b.all - a.cancelled / a.all)[0]
  if (risky) {
    advice.push({
      id: 'CANCELLATIONS',
      title: `${getChannel(risky.channel).label}: otkazano ${percent(risky.cancelled / risky.all)} rezervacija`,
      why: `Otkazano je ${risky.cancelled} od ${risky.all}.`,
      todo: 'Razmisli o strožijem uslovu otkazivanja ili o jeftinijoj cijeni bez povrata.',
    })
  }

  const directStays = year.byFound.reduce((sum, row) => sum + row.stays, 0)
  const unknown = year.byFound
    .filter((row) => row.foundVia === null || row.foundVia === 'UNKNOWN')
    .reduce((sum, row) => sum + row.stays, 0)
  if (unknown >= 5 && unknown / directStays >= 0.2) {
    advice.push({
      id: 'UNKNOWN_SOURCE',
      title: 'Za dio gostiju se ne zna kako su nas našli',
      why: `Bez odgovora je ${unknown} od ${directStays} direktnih rezervacija.`,
      todo: 'Pitaj svakog gosta: „Kako ste čuli za nas?“',
    })
  }

  return advice.map((item) => ({ ...item, title: capital(item.title) }))
}
