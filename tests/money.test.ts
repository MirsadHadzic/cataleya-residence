import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatMoney, parseAmount, toEur } from '@/lib/money'

test('amounts are read the way people type them', () => {
  const cases: [string, number | null][] = [
    ['80', 80], ['80,50', 80.5], ['80.5', 80.5], ['1.200', 1200], ['1.200,50', 1200.5], ['1,200.50', 1200.5],
    ['1 240,50', 1240.5], ['160 KM', 160], ['€ 240.50', 240.5], ['0,125', 0.125], ['12.500', 12500],
    ['', null], ['besplatno', null], ['5-6', null],
  ]
  for (const [text, expected] of cases) assert.equal(parseAmount(text), expected, `"${text}"`)
})

test('KM is converted with the fixed rate', () => {
  assert.equal(formatMoney(toEur(160, 'BAM'), 'BAM'), '160 KM')
  assert.equal(formatMoney(toEur(160, 'BAM')), '81,81 €')
  assert.equal(formatMoney(1240), '1.240 €')
  assert.equal(formatMoney(1240.5), '1.240,50 €')
  assert.equal(formatMoney(1240.5, 'EUR', { cents: false }), '1.241 €')
  assert.equal(formatMoney(-15), '−15 €')
})
