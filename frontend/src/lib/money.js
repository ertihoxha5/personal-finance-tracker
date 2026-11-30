// Shared money helpers. Amounts travel as decimal strings ("1250.00"), exactly as the
// API sends them. API strings are formatted exactly with BigInt and their fraction;
// numeric chart coordinates use Number for display only. Input parsing stays on strings.

const LOCALE = 'en-IE'
const MINUS = '−'
const MAX_INTEGER_DIGITS = 12

const plain = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'EUR',
})
const signedFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'EUR',
  signDisplay: 'exceptZero',
})

// formatEUR("-1250.5") -> "−€1,250.50". Zero (including "-0.00") is always "€0.00".
// With { signed: true } positive amounts get a "+" too, for income/expense lists.
export function formatEUR(amount, { signed = false } = {}) {
  return formatMoney(amount, 'EUR', { signed })
}

// API decimal strings keep every cent; numbers are accepted for chart labels only.
export function formatMoney(amount, currency = 'EUR', { signed = false } = {}) {
  if (typeof amount === 'string' && /^-?\d+(?:\.\d{1,2})?$/.test(amount)) {
    const negative = amount.startsWith('-')
    const [integer, fraction = ''] = amount.replace(/^-/, '').split('.')
    const nonzero = /[1-9]/.test(integer + fraction)
    try {
      const formatter = new Intl.NumberFormat(LOCALE, {
        style: 'currency',
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
      const text = formatter
        .formatToParts(BigInt(integer))
        .map((part) =>
          part.type === 'fraction' ? fraction.padEnd(2, '0') : part.value,
        )
        .join('')
      return (nonzero && negative ? MINUS : nonzero && signed ? '+' : '') + text
    } catch {
      return '—'
    }
  }
  if (typeof amount !== 'string' && typeof amount !== 'number') return '—'
  const value = Number(amount)
  if (!Number.isFinite(value)) return '—'
  const nonNegativeZero = value === 0 ? 0 : value
  return (signed ? signedFormat : plain)
    .format(nonNegativeZero)
    .replace('-', MINUS)
}

const INPUT_PATTERN = /^(-)?(\d*)(?:[.,](\d*))?$/

// Parse what a user typed into a normalised decimal string.
// Accepts "12", "12.5", "12,50", ".5" and "12."; rejects signs, letters,
// thousands separators and more than two decimals. A leading "-" is accepted only with
// { allowNegative: true }, for opening balances of existing debts.
// Returns { value: "12.50" | null, error: string | null }.
export function parseMoneyInput(text, { allowNegative = false } = {}) {
  const trimmed = text.trim()
  if (trimmed === '') return { value: null, error: null }

  const match = INPUT_PATTERN.exec(trimmed)
  if (
    !match ||
    (match[2] === '' && (match[3] ?? '') === '') ||
    (match[1] && !allowNegative)
  ) {
    return {
      value: null,
      error: allowNegative
        ? 'Enter an amount like 12.50 or -250.00.'
        : 'Enter an amount like 12.50.',
    }
  }

  const [, sign = '', integerDigits, fractionDigits = ''] = match
  if (fractionDigits.length > 2) {
    return { value: null, error: 'Use at most 2 decimal places.' }
  }

  const integerPart = integerDigits.replace(/^0+(?=\d)/, '') || '0'
  if (integerPart.length > MAX_INTEGER_DIGITS) {
    return { value: null, error: 'That amount is too large.' }
  }

  const digits = `${integerPart}.${fractionDigits.padEnd(2, '0')}`
  // "-0" and "-0.00" are just zero; never emit a negative zero.
  return {
    value: sign && /[1-9]/.test(digits) ? `-${digits}` : digits,
    error: null,
  }
}
