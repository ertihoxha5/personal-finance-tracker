import assert from 'node:assert/strict'
import test from 'node:test'
import { formatMoney, formatEUR, parseMoneyInput } from '../src/lib/money.js'

test('currency display preserves exact cents even beyond floating point precision', () => {
  assert.equal(formatEUR('9007199254740993.01'), '€9,007,199,254,740,993.01')
  assert.equal(formatEUR('-0.01'), '−€0.01')
  assert.equal(formatEUR('0.00', { signed: true }), '€0.00')
  assert.equal(formatEUR('12.50', { signed: true }), '+€12.50')
  assert.match(formatMoney('12.50', 'USD'), /12\.50/)
  assert.equal(parseMoneyInput('-0.00', { allowNegative: true }).value, '0.00')
})
