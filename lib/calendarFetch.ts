// lib/calendarFetch.ts
// Downloads a platform's calendar. The address is typed in by a host, so it is checked first:
// only https, only public internet addresses, limited time, size and number of redirects.
import { lookup } from 'node:dns/promises'
import { BlockList, isIP } from 'node:net'

const TIMEOUT_MS = 15_000
const MAX_BYTES = 3_000_000
const MAX_REDIRECTS = 3

const PRIVATE = new BlockList()
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
  ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) PRIVATE.addSubnet(net, bits, 'ipv4')
for (const [net, bits] of [['::', 127], ['64:ff9b::', 96], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]] as const) PRIVATE.addSubnet(net, bits, 'ipv6')

export function isPublicAddress(address: string): boolean {
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1]
  const ip = mapped ?? address
  const version = isIP(ip)
  if (!version || (version === 6 && /^::ffff:/i.test(ip))) return false
  return !PRIVATE.check(ip, version === 6 ? 'ipv6' : 'ipv4')
}

/** The address in the form that is saved and used, or an error that says what is wrong. */
export function checkCalendarUrl(value: string): URL {
  let url: URL
  try {
    // Some calendars are offered as webcal:// links.
    url = new URL(value.trim().replace(/^webcals?:/i, 'https:'))
  } catch {
    throw new Error('Ovo nije link. Kopirajte cijeli link kalendara, počinje sa https.')
  }
  if (url.protocol !== 'https:') throw new Error('Link kalendara mora početi sa https.')
  if (url.username || url.password || url.port) throw new Error('Ovaj link nije podržan.')
  if (isIP(url.hostname.replace(/^\[|\]$/g, '')) || !url.hostname.includes('.')) throw new Error('Ovaj link nije podržan.')
  return url
}

async function assertPublic(url: URL) {
  const addresses = await lookup(url.hostname, { all: true }).catch(() => {
    throw new Error('Adresa kalendara ne postoji.')
  })
  if (!addresses.every(({ address }) => isPublicAddress(address))) throw new Error('Ovaj link nije podržan.')
}

async function readLimited(response: Response): Promise<string> {
  const reader = response.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BYTES) {
      await reader.cancel()
      throw new Error('Kalendar je prevelik.')
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString('utf8')
}

export async function fetchCalendar(address: string): Promise<string> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  let url = checkCalendarUrl(address)
  try {
    for (let step = 0; step <= MAX_REDIRECTS; step += 1) {
      await assertPublic(url)
      const response = await fetch(url, {
        redirect: 'manual', signal, cache: 'no-store',
        headers: { accept: 'text/calendar, text/plain, */*', 'user-agent': 'CataleyaResidence-Calendar/1.0' },
      })
      const next = response.status >= 300 && response.status < 400 ? response.headers.get('location') : null
      if (next) {
        await response.body?.cancel()
        url = checkCalendarUrl(new URL(next, url).toString())
        continue
      }
      if (!response.ok) throw new Error(`Platforma nije dala kalendar (greška ${response.status}).`)
      return await readLimited(response)
    }
  } catch (error) {
    if (signal.aborted) throw new Error('Platforma se predugo ne javlja.')
    // "fetch failed" says nothing to a host.
    if (error instanceof TypeError) throw new Error('Platforma se ne javlja.')
    throw error
  }
  throw new Error('Link kalendara vodi na previše drugih adresa.')
}
