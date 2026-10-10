export type ParsedIngredient = {
  quantity: string
  name: string
}

const FRACTIONS = '½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅐⅛⅜⅝⅞⅑⅒'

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
  'cm',
  't',
].join('|')

// Unit abbreviations may end with a period, and must not run into the next
// word ("1 lemon" is not "1 l" of "emon").
export const UNIT = String.raw`(?:${UNITS})\.?(?=[\s,)(/]|$)`
export const PAREN = String.raw`\([^)]*\)`
// A package size between the count and its unit: "1 (15 oz) can", "2 15-ounce cans"
const SIZE = String.raw`(?:${PAREN}|${AMOUNT}\s*-?\s*${UNIT})`
const MEASURE = String.raw`${AMOUNT}(?:\s*${SIZE})?(?:\s*${UNIT})?(?:\s*${PAREN})?`
const MEASURE_WITH_UNIT = String.raw`${AMOUNT}\s*${UNIT}(?:\s*${PAREN})?`

// Measures can be combined: "½ cup + 2 tbsp", "100g/3½oz", "1lb 5oz"
const QUANTITY = new RegExp(
  String.raw`^(?:an?\s+${UNIT}|${MEASURE}(?:\s*(?:\+|plus|\/)\s*${MEASURE}|\s+${MEASURE_WITH_UNIT})*)`,
  'i',
)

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
