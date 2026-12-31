// app/admin/export/route.ts
// All reservations of a period as a table for Excel (CSV with ; and a byte order mark, so that
// Excel opens it with the right columns and letters).
import { loadAdminData } from '@/lib/adminData'
import { verifyAdminSession } from '@/lib/auth'
import { foundLabel, getChannel } from '@/lib/channels'
import { countryName } from '@/lib/countries'
import { isDayKey, nightsOf, numericDay } from '@/lib/dates'
import { commissionOf, countsForPartner } from '@/lib/report'

export const dynamic = 'force-dynamic'

const number = (value: number | null) => (value === null ? '' : value.toFixed(2).replace('.', ','))

/** Text that starts like a formula would be run by Excel, so it gets an apostrophe. */
function cell(value: string | number): string {
  const text = String(value)
  const safe = /^[=+\-@\t]/.test(text) && !/^-?[\d.,]+$/.test(text) ? `'${text}` : text
  return /[;"\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export async function GET(request: Request) {
  await verifyAdminSession()
  const query = new URL(request.url).searchParams
  const [from, to, apartment] = ['from', 'to', 'apartment'].map((name) => query.get(name))
  if (!isDayKey(from) || !isDayKey(to)) return new Response('from i to su obavezni', { status: 400 })
  const data = await loadAdminData()
  const name = (id: string) => data.apartments.find((a) => a.id === id)?.name ?? ''

  const rows = data.stays
    .filter((stay) => stay.from < to && stay.to > from && (!apartment || stay.apartmentId === apartment))
    .map((stay) => [
      numericDay(stay.from), numericDay(stay.to), nightsOf(stay.from, stay.to), name(stay.apartmentId), getChannel(stay.channel).label,
      getChannel(stay.channel).kind === 'DIRECT' ? foundLabel(stay.foundVia) : '', stay.country ? countryName(stay.country) : '', stay.guest ?? '',
      stay.bookedOn ? numericDay(stay.bookedOn) : '', number(stay.total), number(commissionOf(stay, data.rates)),
      stay.total !== null && countsForPartner(stay) ? number((stay.total * data.rates.partner) / 100) : '', stay.reference ?? '',
    ])
  const head = ['Dolazak', 'Odlazak', 'Noći', 'Apartman', 'Kako je rezervisao', 'Gdje nas je našao', 'Država', 'Gost', 'Rezervisano', 'Cijena EUR', 'Provizija EUR', 'Dogovoreni dio EUR', 'Broj rezervacije']
  const text = `\uFEFF${[head, ...rows].map((row) => row.map(cell).join(';')).join('\r\n')}\r\n`
  return new Response(text, {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="cataleya-${from}-${to}.csv"`, 'cache-control': 'no-store' },
  })
}
