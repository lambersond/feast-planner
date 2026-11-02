import { UNIT_WORDS } from '@/constants/units'
import type { ParsedIngredient } from './types'

// The fractions written as one character, by what they're worth
const FRACTION_VALUES: Record<string, number> = {
  '½': 1 / 2,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '¼': 1 / 4,
  '¾': 3 / 4,
  '⅕': 1 / 5,
  '⅖': 2 / 5,
  '⅗': 3 / 5,
  '⅘': 4 / 5,
  '⅙': 1 / 6,
  '⅚': 5 / 6,
  '⅐': 1 / 7,
  '⅛': 1 / 8,
  '⅜': 3 / 8,
  '⅝': 5 / 8,
  '⅞': 7 / 8,
  '⅑': 1 / 9,
  '⅒': 1 / 10,
}

const FRACTIONS = Object.keys(FRACTION_VALUES).join('')

export const NUMBER = [
  String.raw`\d+\s+\d+\s*\/\s*\d+`, // 1 1/2
  String.raw`\d+\s*\/\s*\d+`, // 1/2
  String.raw`\d+(?:[.,]\d+)?(?:\s*[${FRACTIONS}])?`, // 2, 1.5, 1½
  `[${FRACTIONS}]`, // ½
].join('|')

export const AMOUNT = String.raw`(?:${NUMBER})(?:\s*(?:-|–|—|to|or)\s*(?:${NUMBER}))?`

const UNITS = [
  String.raw`fl\.?\s*oz`,
  String.raw`fluid\s+ounces?`,
  'cups?',
  'c',
  'tablespoons?',
  'tbsps?',
  'tbls?',
  'tbs',
  'tb',
  'teaspoons?',
  'tsps?',
  'ounces?',
  'oz',
  'pounds?',
  'lbs?',
  '#',
  'kilograms?',
  'kilos?',
  'kg',
  'grams?',
  'gr',
  'g',
  'milligrams?',
  'mg',
  'millilit(?:er|re)s?',
  'ml',
  'centilit(?:er|re)s?',
  'cl',
  'decilit(?:er|re)s?',
  'dl',
  'lit(?:er|re)s?',
  'l',
  'quarts?',
  'qts?',
  'pints?',
  'pts?',
  'gallons?',
  'gal',
  'cloves?',
  'cans?',
  'tins?',
  'jars?',
  'bottles?',
  'packages?',
  'packets?',
  'pkgs?',
  'boxes',
  'box',
  'bags?',
  'sticks?',
  'slices?',
  'pieces?',
  'pcs?',
  'pinch(?:es)?',
  'dash(?:es)?',
  'drops?',
  'handfuls?',
  'bunch(?:es)?',
  'sprigs?',
  'stalks?',
  'heads?',
  'fillets?',
  'sheets?',
  'scoops?',
  'cubes?',
  'inch(?:es)?',
  'in',
  'centimet(?:er|re)s?',
  'cm',
  't',
].join('|')

// Unit abbreviations may end with a period, and must not run into the next
// word ("1 lemon" is not "1 l" of "emon").
export const UNIT = String.raw`(?:${UNITS})\.?(?=[\s,)(/]|$)`
export const PAREN = String.raw`\([^)]*\)`
// A package size between the count and its unit: "1 (15 oz) can", "2 15-ounce cans"
export const SIZE = String.raw`(?:${PAREN}|${AMOUNT}\s*-?\s*${UNIT})`
const MEASURE = String.raw`${AMOUNT}(?:\s*${SIZE})?(?:\s*${UNIT})?(?:\s*${PAREN})?`
const MEASURE_WITH_UNIT = String.raw`${AMOUNT}\s*${UNIT}(?:\s*${PAREN})?`

// Measures can be combined: "½ cup + 2 tbsp", "100g/3½oz", "1lb 5oz"
const QUANTITY = new RegExp(
  String.raw`^(?:an?\s+${UNIT}|${MEASURE}(?:\s*(?:\+|plus|\/)\s*${MEASURE}|\s+${MEASURE_WITH_UNIT})*)`,
  'i',
)

const UNIT_OF = new Map(
  Object.entries(UNIT_WORDS).flatMap(([unit, words]) =>
    words.map(word => [word, unit]),
  ),
)

/** The short unit a unit as written stands for: "tbsp" for "Tablespoons". */
export function unitOf(text: string) {
  // Units are written with periods anywhere, as "fl. oz." is
  const word = text.replaceAll('.', '').replaceAll(/\s+/g, ' ').trim()
  // Recipes write a tablespoon as T, and a teaspoon as t
  if (word === 'T') return 'tbsp'
  return UNIT_OF.get(word.toLowerCase()) ?? word.toLowerCase()
}

/** What a number as written is worth: 1.5 for "1 1/2", "1½" or "1,5". */
export function numberOf(text: string): number | undefined {
  const value = text.replaceAll(/\s*\/\s*/g, '/').trim()
  const mixed = /^(\d+)\s+(\d+)\/(\d+)$/.exec(value)
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])
  const fraction = /^(\d+)\/(\d+)$/.exec(value)
  if (fraction) return Number(fraction[1]) / Number(fraction[2])
  const plain = /^(\d+(?:[.,]\d+)?)?\s*(\D)?$/u.exec(value)
  if (!plain || !(plain[1] || plain[2])) return
  const whole = Number((plain[1] ?? '0').replace(',', '.'))
  if (!plain[2]) return whole
  return plain[2] in FRACTION_VALUES
    ? whole + FRACTION_VALUES[plain[2]]
    : undefined
}

/**
 * Splits an ingredient line such as `1 1/2 cups flour, sifted` into its
 * quantity (`1 1/2 cups`) and name (`flour, sifted`). Lines without a leading
 * amount, like `salt to taste`, keep the whole line as the name.
 */
export function parseIngredient(line: string): ParsedIngredient {
  const text = line
    .replace(/^[\s•·*▢☐-]+/, '')
    .replaceAll(/\s+/g, ' ')
    .trim()

  const quantity = QUANTITY.exec(text)?.[0].trim() ?? ''
  const name = text
    .slice(quantity.length)
    .replace(/^[\s,]+/, '')
    .replace(/^of\s+/i, '')
    .trim()

  if (!quantity || !name) return { quantity: '', name: text }

  return { quantity, name }
}

export function formatIngredient({ quantity, name }: ParsedIngredient) {
  return [quantity, name].filter(Boolean).join(' ')
}
