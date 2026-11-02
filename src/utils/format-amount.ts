import {
  AMOUNT,
  NUMBER,
  SIZE,
  UNIT,
  numberOf,
  unitOf,
} from './parse-ingredient'
import { PLURALS } from '@/constants/units'

// The fractions cooks measure in, by what they're worth, and how near a
// decimal must be to be one: sixths only when it's one to two places, as
// 0.17 is
const COOKING_FRACTIONS: [string, number, number][] = [
  ['⅛', 1 / 8, 0.02],
  ['⅙', 1 / 6, 0.005],
  ['¼', 1 / 4, 0.02],
  ['⅓', 1 / 3, 0.02],
  ['⅜', 3 / 8, 0.02],
  ['½', 1 / 2, 0.02],
  ['⅝', 5 / 8, 0.02],
  ['⅔', 2 / 3, 0.02],
  ['¾', 3 / 4, 0.02],
  ['⅚', 5 / 6, 0.005],
  ['⅞', 7 / 8, 0.02],
]

// How near a fraction written as one must be: exactly, give or take rounding
const EXACT = 1e-9

// A number in thousands, as 1,000 is, rather than 1,5 with a decimal comma,
// or as 1.000 and 1.500 are where the comma is the decimal point, since a
// decimal to three places doesn't end in a 0
const THOUSANDS = /^[1-9]\d{0,2}(?:(?:,\d{3})+|\.\d\d0)$/

// Two numbers with a range between them, such as 1-2 or 1 to 2
const RANGE = new RegExp(
  String.raw`^(${NUMBER})\s*(-|–|—|to|or)\s*(${NUMBER})$`,
  'i',
)

// A fraction typed as one, such as 1/2
const TYPED_FRACTION = /^\d+\s*\/\s*\d+$/

// An amount, then any size of each before its unit, as in "1 (15 oz) can"
// or "2 15-ounce cans", then any unit, but not in a word or another number
const MEASURE = new RegExp(
  String.raw`(?<![\w.,])(${AMOUNT})(?:\s*(${SIZE})(?=\s*${UNIT}))?(?:(\s*-?\s*)(${UNIT}))?(?![\w.])`,
  'gi',
)

// What a number as written is worth, with its thousands
const valueOf = (text: string) =>
  THOUSANDS.test(text) ? Number(text.replaceAll(/[.,]/g, '')) : numberOf(text)

/**
 * A number as shown, its part of one as a fraction character when it's one
 * a cook measures: "1½" for "1.5", "1 1/2" or "1 ½". A decimal need only be
 * near it, but a fraction typed must be it exactly. Anything else stays as
 * it's written, but with a decimal point for a decimal comma.
 */
function formatNumber(text: string) {
  const value = valueOf(text)
  if (value === undefined || !Number.isFinite(value) || THOUSANDS.test(text)) {
    return text
  }
  if (Number.isInteger(value)) return String(value)
  const decimal = /[.,]/.test(text)
  const whole = Math.floor(value)
  const [fraction] =
    COOKING_FRACTIONS.find(
      ([, worth, near]) =>
        Math.abs(value - whole - worth) <= (decimal ? near : EXACT),
    ) ?? []
  if (fraction) return `${whole || ''}${fraction}`
  return decimal ? text.replace(',', '.') : text
}

// Units that say how big a piece is, as in "2 inch piece" or "1 inch
// cubes", where the rest of the line is the ingredient's name, so they stay
// single
const SIZE_UNITS = new Set(['inch'])

/**
 * An amount, or a range such as "1–1½" with an en dash, as it's shown, and
 * the most it is, which says whether its unit is plural.
 */
function formatRange(text: string) {
  const range = RANGE.exec(text)
  if (!range) return { shown: formatNumber(text), most: valueOf(text) }
  const [, low, between, high] = range
  const dash = !/^(?:to|or)$/i.test(between)
  // "1-1/2 cups" is one and a half, not a range, but "0-1/4 tsp" is one
  const fraction = dash && /^[1-9]\d*$/.test(low) && TYPED_FRACTION.test(high)
  if (fraction && (numberOf(high) ?? 1) < 1) {
    const mixed = `${low} ${high}`
    return { shown: formatNumber(mixed), most: numberOf(mixed) }
  }
  return {
    shown: `${formatNumber(low)}${dash ? '–' : ` ${between} `}${formatNumber(high)}`,
    most: valueOf(high),
  }
}

// One measure, as MEASURE matched it, as it's shown
function formatMeasure(
  written: string,
  amount: string,
  size = '',
  between = '',
  unit = '',
) {
  const { shown, most } = formatRange(amount)
  if (most === undefined || !Number.isFinite(most)) return written
  const sized = size && ` ${formatAmount(size)}`
  if (!unit) return `${shown}${sized}`
  // A unit after a hyphen describes one, as "15-ounce" does, so it's single
  const hyphen = between.includes('-')
  const short = unitOf(unit)
  const plural = !hyphen && most > 1 && !SIZE_UNITS.has(short)
  const label = plural ? (PLURALS[short] ?? short) : short
  return `${shown}${sized}${hyphen ? '-' : ' '}${label}`
}

/**
 * An ingredient's amount as it's shown: decimals and typed fractions near
 * one a cook measures as fraction characters, ranges with an en dash, and
 * units short and spelled one way, plural when there's more than one, as in
 * "1–1½ cups" for "1-1.5 cups". Nothing is converted, and what isn't an
 * amount, such as "to taste", stays as it's written.
 */
export function formatAmount(quantity: string): string {
  return quantity
    .replaceAll(/\s+/g, ' ')
    .trim()
    .replaceAll(MEASURE, formatMeasure)
}
