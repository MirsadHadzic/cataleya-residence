// components/admin/record/format.ts
// Short texts used on several admin pages.
import { formatMoney, type Currency } from '@/lib/money'

export const money = (eur: number, currency: Currency = 'EUR') => formatMoney(eur, currency, { cents: false })
export const percent = (value: number) => `${Math.round(value * 100)}%`
export const decimal = (value: number) => value.toFixed(1).replace('.', ',')

/** 1 gost, 2 gosta, 5 gostiju */
export function plural(n: number, one: string, few: string, many: string): string {
  const last = n % 10
  const teens = n % 100 > 10 && n % 100 < 15
  return `${n} ${last === 1 && !teens ? one : last >= 2 && last <= 4 && !teens ? few : many}`
}

/** One period at the end, also after "u 2027." */
export const sentence = (text: string) => `${text.replace(/\.$/, '')}.`
