// lib/money.ts
// Amounts are saved in EUR. The Bosnian mark (KM, BAM) has a fixed rate to the euro.

export const BAM_PER_EUR = 1.95583

export type Currency = 'EUR' | 'BAM'

export function isCurrency(value: unknown): value is Currency {
  return value === 'EUR' || value === 'BAM'
}

export function toEur(amount: number, currency: Currency): number {
  return currency === 'BAM' ? amount / BAM_PER_EUR : amount
}

export function fromEur(amount: number, currency: Currency): number {
  return currency === 'BAM' ? amount * BAM_PER_EUR : amount
}

/** "1.240 €" or "2.425 KM"; cents only when there are any. */
export function formatMoney(eur: number, currency: Currency = 'EUR', options: { cents?: boolean } = {}): string {
  const value = Math.round(fromEur(eur, currency) * 100) / 100
  const cents = options.cents ?? Math.abs(value - Math.round(value)) >= 0.005
  const [whole, fraction] = Math.abs(value).toFixed(cents ? 2 : 0).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${value < 0 ? '−' : ''}${grouped}${fraction ? `,${fraction}` : ''} ${currency === 'BAM' ? 'KM' : '€'}`
}

/** Reads what a person types: "80", "80,50", "1.200", "1.200,50", "1,200.50". */
export function parseAmount(text: string): number | null {
  const cleaned = text.replace(/[^\d.,-]/g, '')
  if (!/\d/.test(cleaned)) return null
  const lastComma = cleaned.lastIndexOf(',')
  const lastDot = cleaned.lastIndexOf('.')
  let normalized = cleaned
  if (lastComma >= 0 && lastDot >= 0) {
    // Both signs: the last one separates the cents.
    normalized = lastComma > lastDot
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.replace(/,/g, '')
  } else if (lastComma >= 0 || lastDot >= 0) {
    const sign = lastComma >= 0 ? ',' : '.'
    const pieces = cleaned.split(sign)
    // "1.200" or "1.200.000": groups of three digits are thousands, anything else is cents.
    const thousands = pieces.length > 2 || (pieces[1].length === 3 && pieces[0].replace('-', '').length <= 3 && pieces[0] !== '0')
    normalized = thousands ? pieces.join('') : pieces.join('.')
  }
  const value = Number(normalized)
  return Number.isFinite(value) ? value : null
}
