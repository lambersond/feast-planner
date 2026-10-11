import { AMOUNT, NUMBER, PAREN, UNIT } from './parse-ingredient'

/** An ingredient of a planned recipe, listed once for each meal it's planned for. */
export type MealIngredient = {
  quantity: string
  name: string
  recipe: string
  /** The planned meal it's for. */
  meal: number
}

/** A line on the shopping list. */
export type ShoppingItem = {
  /** The same whenever the list is made, so what's checked off carries over. */
  key: string
  name: string
  /** How much the meals need altogether, such as "3 cups" or "1 cup + 2 tbsp". */
  amount: string
  /** The recipes that need it, in the order they're planned. */
  recipes: string[]
  /** The planned meals that need it. */
  meals: number[]
}

type Measure = { low: number; high: number; unit: string; size: string }

const FRACTIONS: Record<string, number> = {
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

// The words recipes use for a unit, by the one the list shows
const UNIT_WORDS: Record<string, string[]> = {
  cup: ['c', 'cup', 'cups'],
  tbsp: [
    'tablespoon',
    'tablespoons',
    'tbsp',
    'tbsps',
    'tbl',
    'tbls',
    'tbs',
    'tb',
  ],
  tsp: ['teaspoon', 'teaspoons', 'tsp', 'tsps', 't'],
  'fl oz': ['fl oz', 'floz', 'fluid ounce', 'fluid ounces'],
  oz: ['ounce', 'ounces', 'oz'],
  lb: ['pound', 'pounds', 'lb', 'lbs'],
  kg: ['kilogram', 'kilograms', 'kilo', 'kilos', 'kg'],
  g: ['gram', 'grams', 'gr', 'g'],
  mg: ['milligram', 'milligrams', 'mg'],
  ml: ['milliliter', 'milliliters', 'millilitre', 'millilitres', 'ml'],
  cl: ['centiliter', 'centiliters', 'centilitre', 'centilitres', 'cl'],
  dl: ['deciliter', 'deciliters', 'decilitre', 'decilitres', 'dl'],
  l: ['liter', 'liters', 'litre', 'litres', 'l'],
  qt: ['quart', 'quarts', 'qt', 'qts'],
  pt: ['pint', 'pints', 'pt', 'pts'],
  gal: ['gallon', 'gallons', 'gal'],
  clove: ['clove', 'cloves'],
  can: ['can', 'cans', 'tin', 'tins'],
  jar: ['jar', 'jars'],
  bottle: ['bottle', 'bottles'],
  package: ['package', 'packages', 'packet', 'packets', 'pkg', 'pkgs'],
  box: ['box', 'boxes'],
  bag: ['bag', 'bags'],
  stick: ['stick', 'sticks'],
  slice: ['slice', 'slices'],
  piece: ['piece', 'pieces', 'pc', 'pcs'],
  pinch: ['pinch', 'pinches'],
  dash: ['dash', 'dashes'],
  drop: ['drop', 'drops'],
  handful: ['handful', 'handfuls'],
  bunch: ['bunch', 'bunches'],
  sprig: ['sprig', 'sprigs'],
  stalk: ['stalk', 'stalks'],
  head: ['head', 'heads'],
  fillet: ['fillet', 'fillets'],
  sheet: ['sheet', 'sheets'],
  scoop: ['scoop', 'scoops'],
  cube: ['cube', 'cubes'],
  inch: ['inch', 'inches'],
  cm: ['cm'],
}

const UNIT_OF = new Map(
  Object.entries(UNIT_WORDS).flatMap(([unit, words]) =>
    words.map(word => [word, unit]),
  ),
)

// Units that read better as plurals, such as "2 cups" but "2 tbsp"
const PLURALS: Record<string, string> = {
  cup: 'cups',
  clove: 'cloves',
  can: 'cans',
  jar: 'jars',
  bottle: 'bottles',
  package: 'packages',
  box: 'boxes',
  bag: 'bags',
  stick: 'sticks',
  slice: 'slices',
  piece: 'pieces',
  pinch: 'pinches',
  dash: 'dashes',
  drop: 'drops',
  handful: 'handfuls',
  bunch: 'bunches',
  sprig: 'sprigs',
  stalk: 'stalks',
  head: 'heads',
  fillet: 'fillets',
  sheet: 'sheets',
  scoop: 'scoops',
  cube: 'cubes',
  inch: 'inches',
}

// Units some recipes put after the name, as in "2 garlic cloves"
const TRAILING_UNITS = new Set(['clove', 'head', 'stalk', 'sprig', 'bunch'])

// An amount, maybe the size of each (as in "2 15-ounce cans" or "1 (15 oz)
// can"), maybe a unit, then maybe a note in brackets such as "(240ml)"
const MEASURE = new RegExp(
  String.raw`^(?:(an?)\s+|(${AMOUNT})\s*)(?:(${PAREN}|${AMOUNT}\s*-?\s*${UNIT})\s*(?=${UNIT}))?(${UNIT})?\s*(?:${PAREN})?\s*`,
  'i',
)

// A package size, such as 15-ounce
const SIZE = new RegExp(String.raw`^(${AMOUNT})\s*-?\s*(${UNIT})$`, 'i')

// Words about how full to fill a measure, which don't change what to buy
const MEASURING = /\b(?:heaping|heaped|level|scant|rounded|generous|packed)\b/gi

function unitOf(text: string) {
  const word = text.replace(/\.$/, '').replaceAll(/\s+/g, ' ')
  // Recipes write a tablespoon as T, and a teaspoon as t
  if (word === 'T') return 'tbsp'
  return UNIT_OF.get(word.toLowerCase()) ?? word.toLowerCase()
}

function numberOf(text: string): number | undefined {
  const value = text.replaceAll(/\s*\/\s*/g, '/').trim()
  const mixed = /^(\d+)\s+(\d+)\/(\d+)$/.exec(value)
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])
  const fraction = /^(\d+)\/(\d+)$/.exec(value)
  if (fraction) return Number(fraction[1]) / Number(fraction[2])
  const plain = /^(\d+(?:[.,]\d+)?)?\s*(\D)?$/u.exec(value)
  if (!plain || !(plain[1] || plain[2])) return
  const whole = Number((plain[1] ?? '0').replace(',', '.'))
  if (!plain[2]) return whole
  return plain[2] in FRACTIONS ? whole + FRACTIONS[plain[2]] : undefined
}

function rangeOf(text: string): [number, number] | undefined {
  const parts = text
    .split(new RegExp(String.raw`\s*(?:-|–|—|\bto\b|\bor\b)\s*(?=${NUMBER})`))
    .map(part => numberOf(part))
  if (parts.some(part => part === undefined || !Number.isFinite(part))) return
  const [low, high = low] = parts as number[]
  // "1-1/2 cups" is one and a half, not a range
  return high < low ? [low + high, low + high] : [low, high]
}

/** A package size written the same way each time: "15 oz" for "(15-ounce)". */
function sizeOf(text = '') {
  const size = text.replaceAll(/^\(|\)$/g, '').trim()
  const match = SIZE.exec(size)
  const range = match && rangeOf(match[1])
  if (!match || !range) return size
  const [low, high] = range
  const amount =
    low === high
      ? formatNumber(low)
      : `${formatNumber(low)}-${formatNumber(high)}`
  return `${amount} ${unitOf(match[2])}`
}

/**
 * The measures in a quantity such as "1 1/2 cups" or "½ cup + 2 tbsp", or
 * the quantity as words when it isn't one, such as "to taste".
 */
function measuresOf(quantity: string): { measures: Measure[]; words?: string } {
  // Recipes give other units after a slash, as in 100g/3½oz: the first will do
  let rest = quantity
    .split(/(?<=[a-z.)])\s*\/\s*/i, 1)[0]
    .replaceAll(MEASURING, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
  const measures: Measure[] = []
  while (rest) {
    const match = MEASURE.exec(rest)
    const range = match && (match[1] ? [1, 1] : rangeOf(match[2]))
    if (!match || !range) break
    const [low, high] = range
    measures.push({
      low,
      high,
      unit: match[4] ? unitOf(match[4]) : '',
      size: sizeOf(match[3]),
    })
    rest = rest
      .slice(match[0].length)
      .replace(/^(?:\+|plus\b|and\b|&)\s*/i, '')
      .trim()
  }
  if (rest || measures.length === 0) {
    return { measures: [], words: quantity.trim() || undefined }
  }
  return { measures }
}

// Words about how to cut or ready it, which don't change what to buy
const PREPARATION = new RegExp(
  String.raw`\b(?:${[
    'finely',
    'roughly',
    'coarsely',
    'thinly',
    'freshly',
    'chopped',
    'diced',
    'minced',
    'sliced',
    'grated',
    'shredded',
    'cubed',
    'halved',
    'quartered',
    'peeled',
    'softened',
    'melted',
    'beaten',
    'divided',
    'packed',
    'firmly',
    'lightly',
    'loosely',
  ].join('|')})\b`,
  'gi',
)

// Sizes, which don't make it a different thing to buy
const SIZES = /\b(?:large|medium|small|extra[\s-]large|jumbo)\b/gi

/** The name to shop for, without notes on readying it: "flour" for "flour, sifted". */
function shoppingName(name: string) {
  return name
    .replaceAll(/\([^)]*\)/g, ' ')
    .split(',', 1)[0]
    .replaceAll(PREPARATION, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
}

function singular(word: string) {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`
  if (/(?:ch|sh|ss|x|o)es$/.test(word)) return word.slice(0, -2)
  if (/[^s]s$/.test(word)) return word.slice(0, -1)
  return word
}

/** The same for every way recipes write it: "Large Eggs" and "egg" match. */
function keyOf(name: string) {
  const words = name
    .toLowerCase()
    .replaceAll(SIZES, ' ')
    .replaceAll(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return ''
  return [...words.slice(0, -1), singular(words.at(-1) ?? '')].join(' ')
}

const COMMON_FRACTIONS: [number, string][] = [
  [1 / 8, '1/8'],
  [1 / 4, '1/4'],
  [1 / 3, '1/3'],
  [3 / 8, '3/8'],
  [1 / 2, '1/2'],
  [5 / 8, '5/8'],
  [2 / 3, '2/3'],
  [3 / 4, '3/4'],
  [7 / 8, '7/8'],
]

/** A number as recipes write them: 1 1/2 rather than 1.5. */
export function formatNumber(value: number) {
  const whole = Math.floor(value + 0.02)
  const rest = value - whole
  if (rest < 0.02) return String(whole)
  const fraction = COMMON_FRACTIONS.find(([of]) => Math.abs(rest - of) < 0.02)
  if (fraction) return whole > 0 ? `${whole} ${fraction[1]}` : fraction[1]
  return String(Math.round(value * 100) / 100)
}

function formatMeasure({ low, high, unit, size }: Measure) {
  const amount =
    low === high
      ? formatNumber(low)
      : `${formatNumber(low)}-${formatNumber(high)}`
  const label = high > 1 ? (PLURALS[unit] ?? unit) : unit
  return [amount, label, size && `(${size})`].filter(Boolean).join(' ')
}

type Line = {
  key: string
  name: string
  totals: Map<string, Measure>
  words: Set<string>
  /** How many times it's needed without saying how much. */
  unmeasured: number
  recipes: string[]
  meals: Set<number>
}

/**
 * The shopping list for meals' ingredients: one line for each thing to buy,
 * with how much of it they need altogether, A to Z. A recipe planned for two
 * meals counts twice.
 */
export function shoppingItems(ingredients: MealIngredient[]): ShoppingItem[] {
  const lines = new Map<string, Line>()

  for (const ingredient of ingredients) {
    let name = shoppingName(ingredient.name)
    const { measures, words } = measuresOf(ingredient.quantity)

    // "2 garlic cloves" is 2 cloves of garlic
    const last = singular(name.split(' ').at(-1)?.toLowerCase() ?? '')
    if (
      name.includes(' ') &&
      TRAILING_UNITS.has(last) &&
      measures.every(measure => !measure.unit)
    ) {
      name = name.split(' ').slice(0, -1).join(' ')
      for (const measure of measures) measure.unit = last
    }

    const key = keyOf(name)
    if (!key) continue

    let line = lines.get(key)
    if (!line) {
      line = {
        key,
        name: name.charAt(0).toUpperCase() + name.slice(1),
        totals: new Map(),
        words: new Set(),
        unmeasured: 0,
        recipes: [],
        meals: new Set(),
      }
      lines.set(key, line)
    }
    if (!line.recipes.includes(ingredient.recipe)) {
      line.recipes.push(ingredient.recipe)
    }
    line.meals.add(ingredient.meal)

    if (words) line.words.add(words)
    else if (measures.length === 0) line.unmeasured++
    for (const measure of measures) {
      const total = `${measure.unit}|${measure.size.toLowerCase()}`
      const sum = line.totals.get(total)
      if (sum) {
        sum.low += measure.low
        sum.high += measure.high
      } else {
        line.totals.set(total, { ...measure })
      }
    }
  }

  return [...lines.values()]
    .map(line => {
      const parts = [
        ...[...line.totals.values()].map(measure => formatMeasure(measure)),
        ...line.words,
      ]
      // Some recipes need it without saying how much
      if (parts.length > 0 && line.unmeasured > 0) parts.push('more')
      return {
        key: line.key,
        name: line.name,
        amount: parts.join(' + '),
        recipes: line.recipes,
        meals: [...line.meals],
      }
    })
    .toSorted((a, b) =>
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
    )
}
