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

// How much a package holds, such as the 15 oz of a 15 oz can
type Size = { low: number; high: number; unit: string }

type Measure = {
  low: number
  high: number
  unit: string
  /** The size of each as written, such as "15-ounce", or "" for none. */
  size: string
  /** The size of each as a number, when it is one. */
  each?: Size
}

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

// Units bought as they come, whatever is in them
const PACKAGES = new Set(['can', 'jar', 'bottle', 'package', 'box', 'bag'])

// An amount, maybe the size of each (as in "2 15-ounce cans" or "1 (15 oz)
// can"), maybe a unit, then maybe a note in brackets such as "(240ml)", or
// the size of a package, as in "1 can (28 oz)"
const MEASURE = new RegExp(
  String.raw`^(?:(an?)\s+|(${AMOUNT})\s*)(?:(${PAREN}|${AMOUNT}\s*-?\s*${UNIT})\s*(?=${UNIT}))?(${UNIT})?\s*(${PAREN})?\s*`,
  'i',
)

// A package size, such as 15-ounce
const SIZE = new RegExp(String.raw`^(${AMOUNT})\s*-?\s*(${UNIT})$`, 'i')

// Words about how full to fill a measure, which don't change what to buy
const MEASURING = /\b(?:heaping|heaped|level|scant|rounded|generous|packed)\b/gi

const SIZE_WORDS = String.raw`(?:large|medium|small|extra[\s-]large|jumbo)`

// Sizes, which don't make it a different thing to buy
const SIZES = new RegExp(String.raw`\b${SIZE_WORDS}\b`, 'gi')

// Sizes in an amount, which count one all the same: "1 large" is 1
const AMOUNT_SIZES = new RegExp(
  String.raw`\b${SIZE_WORDS}(?:[\s-]sized)?\b`,
  'gi',
)

// Amounts that only say some is needed
const SOME_WORDS = [
  'to taste',
  'as needed',
  'as desired',
  'if desired',
  'optional',
  'to serve',
  'to garnish',
  'for serving',
  'for garnish',
  'for garnishing',
  'for topping',
  'for drizzling',
  'for greasing',
  'for dusting',
  'for frying',
]

const SOME = new RegExp(String.raw`^\(?(?:${SOME_WORDS.join('|')})\)?\.?$`, 'i')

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

// A size or note without its brackets
const unbracketed = (text = '') => text.replaceAll(/^\(|\)$/g, '').trim()

/** A package size such as "15-ounce" as a number, when it's one. */
function sizeOf(text: string): Size | undefined {
  const match = SIZE.exec(text)
  const range = match && rangeOf(match[1])
  if (!match || !range) return
  const unit = unitOf(match[2])
  // Cans are labelled in ounces or fluid ounces, meaning the same
  return { low: range[0], high: range[1], unit: unit === 'fl oz' ? 'oz' : unit }
}

/**
 * The measures in a quantity such as "1 1/2 cups" or "½ cup + 2 tbsp", or
 * the quantity as words when it isn't one, such as "a few".
 */
function measuresOf(quantity: string): { measures: Measure[]; words?: string } {
  // Recipes give other units after a slash, as in 100g/3½oz: the first will do
  let rest = quantity
    .split(/(?<=[a-z.)])\s*\/\s*/i, 1)[0]
    .replaceAll(MEASURING, ' ')
    .replaceAll(AMOUNT_SIZES, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
  const measures: Measure[] = []
  while (rest) {
    const match = MEASURE.exec(rest)
    const range = match && (match[1] ? [1, 1] : rangeOf(match[2]))
    if (!match || !range) break
    const [low, high] = range
    const unit = match[4] ? unitOf(match[4]) : ''
    // A size in brackets after a package is its size, as in "1 can (28 oz)",
    // but after anything else it's a note, as in "1 cup (240ml)"
    const after = unbracketed(match[5])
    const size =
      !match[3] && PACKAGES.has(unit) && sizeOf(after)
        ? after
        : unbracketed(match[3])
    measures.push({ low, high, unit, size, each: sizeOf(size) })
    rest = rest
      .slice(match[0].length)
      .replace(/^(?:\+|plus\b|and\b|&)\s*/i, '')
      .trim()
  }
  if (rest || measures.length === 0) {
    const words = quantity.trim()
    // "To taste" says some is needed, but not how much
    if (!words || SOME.test(words)) return { measures: [] }
    return { measures: [], words }
  }
  return { measures }
}

const wordsMatching = (words: string[], flags = 'gi') =>
  new RegExp(String.raw`\b(?:${words.join('|')})\b`, flags)

// Words about how to cut it, which don't change what to buy, unless it's
// bought cut, as diced tomatoes are in a can
const CUT_WORDS = [
  'chopped',
  'diced',
  'minced',
  'sliced',
  'grated',
  'shredded',
  'cubed',
  'halved',
  'quartered',
]

// Other words about readying it, or how good it is, which never do. Toasted,
// crushed, ground, dried and the like make it another thing to buy.
const PREPARATION_WORDS = [
  'finely',
  'roughly',
  'coarsely',
  'thinly',
  'freshly',
  'peeled',
  'softened',
  'melted',
  'beaten',
  'divided',
  'packed',
  'firmly',
  'lightly',
  'loosely',
  'squeezed',
  'crumbled',
  'drained',
  'rinsed',
  'trimmed',
  'pitted',
  'cored',
  'deveined',
  'julienned',
  'smashed',
  'sifted',
  'uncooked',
  'zested',
  'juiced',
  'pure',
  'ripe',
  'very',
]

const PREPARATION = wordsMatching([...CUT_WORDS, ...PREPARATION_WORDS])
const PACKAGED_PREPARATION = wordsMatching(PREPARATION_WORDS)

// Words that describe it, which a comma can follow, as in "boneless, skinless
// chicken breasts"
const DESCRIPTORS = new Set([
  'large',
  'medium',
  'small',
  'extra-large',
  'extra',
  'jumbo',
  ...CUT_WORDS,
  ...PREPARATION_WORDS,
  'fresh',
  'boneless',
  'skinless',
  'bone-in',
  'skin-on',
  'and',
])

// Things that are another thing to buy fresh, as fresh mozzarella and fresh
// pasta are, so "fresh" stays in their names
const FRESH_KEPT = wordsMatching(
  [
    'mozzarella',
    'burrata',
    'pasta',
    'noodles?',
    'fettuccine',
    'linguine',
    'lasagna',
    'ravioli',
    'tortellini',
    'gnocchi',
    'yeast',
    'breadcrumbs?',
    'crumbs?',
    'chorizo',
    'corn',
    'peas?',
    'oregano',
    'turmeric',
    'horseradish',
    'salsa',
    'ham',
    'coconut',
    'bay',
  ],
  'i',
)

// Notes recipes put after a name, as in "olive oil plus more for drizzling"
const NOTES = [
  'plus more',
  'plus extra',
  'to taste',
  'as needed',
  'if needed',
  'if desired',
  'optional',
  'for serving',
  'for garnish',
  'for garnishing',
  'for topping',
  'for drizzling',
  'for greasing',
  'for dusting',
  'for frying',
  'for brushing',
]

const NOTE = new RegExp(String.raw`\s+(?:${NOTES.join('|')})\b.*$`, 'i')

// Whether a name so far only describes it, as "boneless" does
const describesOnly = (text: string) =>
  text
    .toLowerCase()
    .split(/\s+/)
    .map(word => word.replaceAll(/[^a-z-]/g, ''))
    .filter(Boolean)
    .every(word => DESCRIPTORS.has(word))

/**
 * The name to shop for, without notes on readying it: "flour" for "flour,
 * sifted". A packaged one keeps how it's cut: "diced tomatoes" in a can.
 */
function shoppingName(name: string, packaged: boolean) {
  const [first, ...rest] = name
    .replaceAll(/\([^)]*\)/g, ' ')
    .replaceAll(/[*†‡]/g, ' ')
    .split(',')
  let head = first
  for (const next of rest) {
    if (!describesOnly(head)) break
    head += ` ${next}`
  }
  let text = head
    .replaceAll(/\s+/g, ' ')
    .trim()
    .replace(NOTE, '')
    .replaceAll(packaged ? PACKAGED_PREPARATION : PREPARATION, ' ')
  if (!FRESH_KEPT.test(text)) text = text.replaceAll(/\bfresh\b/gi, ' ')
  return (
    text
      // Hyphens left at the edge of a word, as of "fresh-squeezed"
      .replaceAll(/(^|\s)-+|-+(?=\s|$)/g, ' ')
      .replaceAll(/\s+/g, ' ')
      .trim()
      // Joining words left over, as of "peeled and deveined shrimp"
      .replace(/^(?:(?:and|or|&)\s+)+/i, '')
      .replace(/(?:\s+(?:and|or|&))+$/i, '')
      .replaceAll(/\b(and|or)\s+(?:(?:and|or)\s+)+/gi, '$1 ')
      .trim()
  )
}

// Plurals the rules below get wrong
const IRREGULAR = new Map(
  Object.entries({
    leaves: 'leaf',
    loaves: 'loaf',
    halves: 'half',
    calves: 'calf',
    knives: 'knife',
    cookies: 'cookie',
    brownies: 'brownie',
    veggies: 'veggie',
    smoothies: 'smoothie',
    chilies: 'chili',
    chillies: 'chilli',
    quiches: 'quiche',
    brioches: 'brioche',
    pierogies: 'pierogi',
  }),
)

function singular(word: string) {
  const irregular = IRREGULAR.get(word)
  if (irregular) return irregular
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`
  if (/(?:ch|sh|ss|x|o)es$/.test(word)) return word.slice(0, -2)
  if (/[^s]s$/.test(word)) return word.slice(0, -1)
  return word
}

// Other spellings of a word
const SPELLINGS = new Map(
  Object.entries({ yoghurt: 'yogurt', yoghourt: 'yogurt' }),
)

// Cheeses named the same with the word "cheese" or without. Cream, cottage,
// goat and blue cheese aren't, as they'd be another thing without it.
const CHEESES = new Set([
  'asiago',
  'brie',
  'burrata',
  'camembert',
  'cheddar',
  'colby',
  'cotija',
  'emmental',
  'feta',
  'fontina',
  'gorgonzola',
  'gouda',
  'gruyere',
  'halloumi',
  'havarti',
  'jack',
  'manchego',
  'mascarpone',
  'mozzarella',
  'muenster',
  'paneer',
  'parmesan',
  'pecorino',
  'provolone',
  'reggiano',
  'ricotta',
  'romano',
  'swiss',
])

/**
 * Other names for the same thing to buy, by key. Only a whole key matches,
 * so coconut milk is never milk.
 */
export const SAME_AS: ReadonlyMap<string, string> = new Map(
  Object.entries({
    'granulated sugar': 'sugar',
    'white sugar': 'sugar',
    'granulated white sugar': 'sugar',
    'white granulated sugar': 'sugar',
    'confectioner sugar': 'powdered sugar',
    'icing sugar': 'powdered sugar',
    'ground black pepper': 'black pepper',
    'cracked black pepper': 'black pepper',
    'ground pepper': 'black pepper',
    'cayenne pepper': 'cayenne',
    'ground cayenne': 'cayenne',
    'ground cayenne pepper': 'cayenne',
    'crushed red pepper': 'red pepper flake',
    'crushed red pepper flake': 'red pepper flake',
    'jalapeno pepper': 'jalapeno',
    'yellow onion': 'onion',
    'brown onion': 'onion',
    scallion: 'green onion',
    'spring onion': 'green onion',
    'heavy whipping cream': 'heavy cream',
    'parmigiano reggiano': 'parmesan',
    parmigiano: 'parmesan',
    'ground allspice': 'allspice',
    'ground cardamom': 'cardamom',
    'ground cinnamon': 'cinnamon',
    'ground cumin': 'cumin',
    'ground nutmeg': 'nutmeg',
    'ground turmeric': 'turmeric',
    vanilla: 'vanilla extract',
    'bicarbonate of soda': 'baking soda',
    'garbanzo bean': 'chickpea',
    garbanzo: 'chickpea',
    'corn starch': 'cornstarch',
    'romaine lettuce': 'romaine',
    courgette: 'zucchini',
    aubergine: 'eggplant',
    rocket: 'arugula',
    // Oregano on its own is dried, as fresh oregano is named
    oregano: 'dried oregano',
    'basil leaf': 'basil',
    'cilantro leaf': 'cilantro',
    'mint leaf': 'mint',
    'parsley leaf': 'parsley',
    'rosemary leaf': 'rosemary',
    'sage leaf': 'sage',
    'tarragon leaf': 'tarragon',
    'thyme leaf': 'thyme',
    // Variants that do for every recipe, so they're bought by that name
    'all purpose flour': 'flour',
    'ap flour': 'flour',
    'plain flour': 'flour',
    'unbleached all purpose flour': 'flour',
    'unbleached flour': 'flour',
    'unsalted butter': 'butter',
    'whole milk': 'milk',
    'extra virgin olive oil': 'olive oil',
    evoo: 'olive oil',
  }),
)

// What to buy when a recipe names the variant: it does for every recipe
const PREFERRED = new Map(
  Object.entries({
    flour: 'All-purpose flour',
    butter: 'Unsalted butter',
    milk: 'Whole milk',
    'olive oil': 'Extra-virgin olive oil',
  }),
)

/** The same for every way recipes write a name: "Large Eggs" and "egg" match. */
function writtenKey(name: string) {
  const words = name
    // Without accents, as on jalapeño, or apostrophes
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll(/['’‘`]/g, '')
    .replaceAll('&', ' and ')
    .replaceAll(SIZES, ' ')
    // Hyphens too: all-purpose is all purpose
    .replaceAll(/[^\p{L}\p{N}]+/gu, ' ')
    .split(' ')
    .filter(Boolean)
    .map(word => singular(word))
    .map(word => SPELLINGS.get(word) ?? word)
  // Cheddar cheese is cheddar
  if (words.at(-1) === 'cheese' && CHEESES.has(words.at(-2) ?? '')) words.pop()
  return words.join(' ')
}

/** The same for every name of a thing to buy: "scallions" and "green onions". */
function keyOf(name: string) {
  const key = writtenKey(name)
  return SAME_AS.get(key) ?? key
}

/**
 * The key for a name on the list, so what's checked off carries over when
 * keys are made another way. A name on the list has lost the cut words it
 * doesn't need already, so it keeps any left, as "Diced tomatoes" does.
 */
export function listKey(name: string) {
  return keyOf(shoppingName(name, true))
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

// Whether formatNumber writes it without a decimal point
const isClean = (value: number) => !formatNumber(value).includes('.')

// A number as metric amounts and package sizes are written: 1.5, not 1 1/2
const formatDecimal = (value: number) => String(Math.round(value * 100) / 100)

// One amount, or a range such as 2-3
const rangeText = (
  low: number,
  high: number,
  format: (value: number) => string,
) => (low === high ? format(low) : `${format(low)}-${format(high)}`)

const sum = (values: number[]) =>
  values.reduce((total, value) => total + value, 0)

// Totals add up in floating point, so compare them with a little room
const atLeast = (value: number, limit: number) => value >= limit - 1e-9
const atMost = (value: number, limit: number) => value <= limit + 1e-9

// Units that add up together, by how many of the smallest each is. Volume and
// weight don't add up together, and nor do US and metric measures.
const FAMILIES: Record<string, Record<string, number>> = {
  volume: { tsp: 1, tbsp: 3, 'fl oz': 6, cup: 48, pt: 96, qt: 192, gal: 768 },
  weight: { oz: 1, lb: 16 },
  'metric weight': { mg: 0.001, g: 1, kg: 1000 },
  'metric volume': { ml: 1, cl: 10, dl: 100, l: 1000 },
}

// Metric totals are written in the smaller unit, or from 1000 the bigger one
const METRIC: Record<string, [string, string]> = {
  'metric weight': ['g', 'kg'],
  'metric volume': ['ml', 'l'],
}

const familyOf = (unit: string) =>
  Object.keys(FAMILIES).find(family => Object.hasOwn(FAMILIES[family], unit))

// The parts of one that recipes write a unit in: a third of a cup, but not
// a third of a tablespoon
const CUP_GRID = [0, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4]
const TBSP_GRID = [0, 1 / 2]
const LB_GRID = [0, 1 / 4, 1 / 2, 3 / 4]
// What to round cups and teaspoons up to when nothing exact will do
const ROUNDING_GRID = COMMON_FRACTIONS.map(([of]) => of)

// Whether a value is a whole number and one of the parts, as near as
// formatNumber writes it
function onGrid(value: number, grid: number[]) {
  const whole = Math.floor(value + 0.02)
  return grid.some(part => Math.abs(value - whole - part) < 0.02)
}

// Whether both ends of an amount are on the grid of a unit this many times
// bigger
const bothOnGrid = (low: number, high: number, size: number, grid: number[]) =>
  onGrid(low / size, grid) && onGrid(high / size, grid)

// The next value up on the grid, when it isn't on it already
function roundUp(value: number, grid: number[]) {
  if (onGrid(value, grid)) return value
  const whole = Math.floor(value)
  return whole + (grid.find(part => part > 0 && whole + part > value) ?? 1)
}

// An amount of a unit, such as "2 cups", "1-2 tbsp" or a count, "3"
function writeAmount(unit: string, low: number, high = low) {
  const label = atMost(high, 1) ? unit : (PLURALS[unit] ?? unit)
  return [rangeText(low, high, formatNumber), label].filter(Boolean).join(' ')
}

// A metric amount, as a decimal in the smaller unit, or from 1000 the bigger
function writeMetric(low: number, high: number, [small, big]: string[]) {
  const inBig = atLeast(high, 1000)
  const format = (value: number) => {
    if (inBig) return formatDecimal(value / 1000)
    return value >= 10 ? String(Math.round(value)) : formatDecimal(value)
  }
  return `${rangeText(low, high, format)} ${inBig ? big : small}`
}

/**
 * A US volume, in teaspoons, written in cups from a quarter cup, then
 * tablespoons, then teaspoons: exactly when it can be, as "1 cup + 2 tbsp",
 * or else rounded up a little, never written as a decimal.
 */
function writeVolume(tsp: number) {
  if (atLeast(tsp, 12)) {
    const cups = tsp / 48
    if (onGrid(cups, CUP_GRID)) return writeAmount('cup', cups)
    // Quarters of a cup, or else thirds, and the spoons left over
    const quarters = Math.floor((cups + 1e-9) * 4) / 4
    const thirds = Math.floor((cups + 1e-9) * 3) / 3
    for (const whole of [quarters, thirds]) {
      const left = tsp - whole * 48
      if (whole <= 0 || atMost(left, 0) || atLeast(left, 12)) continue
      if (atLeast(left, 3) && onGrid(left / 3, TBSP_GRID)) {
        return `${writeAmount('cup', whole)} + ${writeAmount('tbsp', left / 3)}`
      }
      if (!atLeast(left, 3) && isClean(left)) {
        return `${writeAmount('cup', whole)} + ${writeAmount('tsp', left)}`
      }
    }
    return writeAmount('cup', roundUp(cups, ROUNDING_GRID))
  }
  if (atLeast(tsp, 3)) {
    const tbsp = tsp / 3
    if (onGrid(tbsp, TBSP_GRID)) return writeAmount('tbsp', tbsp)
    const whole = Math.floor(tbsp + 1e-9)
    const left = tsp - whole * 3
    if (isClean(left)) {
      return `${writeAmount('tbsp', whole)} + ${writeAmount('tsp', left)}`
    }
    return writeAmount('tbsp', roundUp(tbsp, TBSP_GRID))
  }
  if (isClean(tsp)) return writeAmount('tsp', tsp)
  return writeAmount('tsp', roundUp(tsp, ROUNDING_GRID))
}

// A range of US volumes, in teaspoons, in one unit for both ends, with no "+"
function writeVolumeRange(low: number, high: number) {
  if (atLeast(high, 12) && bothOnGrid(low, high, 48, CUP_GRID)) {
    return writeAmount('cup', low / 48, high / 48)
  }
  if (atLeast(high, 3) && bothOnGrid(low, high, 3, TBSP_GRID)) {
    return writeAmount('tbsp', low / 3, high / 3)
  }
  // Or else rounded up, in the unit the high end is written in
  if (atLeast(high, 12)) {
    const cups = [low / 48, high / 48].map(end => roundUp(end, ROUNDING_GRID))
    return writeAmount('cup', cups[0], cups[1])
  }
  if (atLeast(high, 3)) {
    const tbsp = [low / 3, high / 3].map(end => roundUp(end, TBSP_GRID))
    return writeAmount('tbsp', tbsp[0], tbsp[1])
  }
  return writeAmount(
    'tsp',
    roundUp(low, ROUNDING_GRID),
    roundUp(high, ROUNDING_GRID),
  )
}

// A US weight, in ounces: ounces under a pound, and pounds from one
function writeWeight(low: number, high: number) {
  if (low !== high) {
    return atLeast(high, 16) && bothOnGrid(low, high, 16, LB_GRID)
      ? writeAmount('lb', low / 16, high / 16)
      : writeAmount('oz', low, high)
  }
  if (!atLeast(low, 16)) return writeAmount('oz', low)
  const pounds = low / 16
  if (onGrid(pounds, LB_GRID)) return writeAmount('lb', pounds)
  const whole = Math.floor(pounds)
  return `${writeAmount('lb', whole)} + ${writeAmount('oz', low - whole * 16)}`
}

/** Measures of a family of units added up, such as cups and tablespoons. */
function writeTotal(family: string, measures: Measure[]) {
  const sizes = FAMILIES[family]
  const low = sum(measures.map(measure => measure.low * sizes[measure.unit]))
  const high = sum(measures.map(measure => measure.high * sizes[measure.unit]))
  if (family in METRIC) return writeMetric(low, high, METRIC[family])

  // In the one unit the recipes wrote, as they wrote it, unless spoons make a
  // cup or more, or teaspoons a tablespoon
  const units = new Set(measures.map(({ unit }) => unit))
  const [unit] = units
  if (
    units.size === 1 &&
    isClean(low / sizes[unit]) &&
    isClean(high / sizes[unit])
  ) {
    const spoons = unit === 'tsp' || unit === 'tbsp'
    if (spoons && atLeast(low, 48) && bothOnGrid(low, high, 48, CUP_GRID)) {
      return writeAmount('cup', low / 48, high / 48)
    }
    if (
      unit === 'tsp' &&
      atLeast(low, 3) &&
      bothOnGrid(low, high, 3, TBSP_GRID)
    ) {
      return writeAmount('tbsp', low / 3, high / 3)
    }
    return writeAmount(unit, low / sizes[unit], high / sizes[unit])
  }
  if (family === 'weight') return writeWeight(low, high)
  return low === high ? writeVolume(low) : writeVolumeRange(low, high)
}

type Sized = { low: number; high: number; each: Size }

// Packages of about the same size, smallest first: within a tenth of the
// smallest, as 15 and 15.5 oz cans are, and in the same unit
function clustersOf(sized: Sized[]) {
  const clusters: Sized[][] = []
  for (const unit of new Set(sized.map(({ each }) => each.unit))) {
    const smallestFirst = sized
      .filter(({ each }) => each.unit === unit)
      .toSorted((a, b) => a.each.low - b.each.low)
    for (const measure of smallestFirst) {
      const cluster = clusters.at(-1)
      if (
        cluster?.[0].each.unit === unit &&
        atMost(measure.each.high, cluster[0].each.low * 1.1)
      ) {
        cluster.push(measure)
      } else {
        clusters.push([measure])
      }
    }
  }
  return clusters
}

/**
 * Measures of a unit that doesn't convert, such as cans or a count, added up
 * for each size: sizes that are numbers smallest first, then sizes that
 * aren't, then no size.
 */
function writeCounts(measures: Measure[]) {
  const [{ unit }] = measures
  const parts: string[] = []

  const sized = measures.flatMap(({ low, high, each }) =>
    each ? [{ low, high, each }] : [],
  )
  for (const cluster of clustersOf(sized)) {
    const low = sum(cluster.map(measure => measure.low))
    const high = sum(cluster.map(measure => measure.high))
    const size = rangeText(
      Math.min(...cluster.map(({ each }) => each.low)),
      Math.max(...cluster.map(({ each }) => each.high)),
      formatDecimal,
    )
    parts.push(
      `${writeAmount(unit, low, high)} (${size} ${cluster[0].each.unit})`,
    )
  }

  const bySize = new Map<string, { low: number; high: number; size: string }>()
  for (const { low, high, size, each } of measures) {
    if (each) continue
    const total = bySize.get(size.toLowerCase())
    if (total) {
      total.low += low
      total.high += high
    } else {
      bySize.set(size.toLowerCase(), { low, high, size })
    }
  }
  for (const { low, high, size } of bySize.values()) {
    if (size) parts.push(`${writeAmount(unit, low, high)} (${size})`)
  }
  const unsized = bySize.get('')
  if (unsized) parts.push(writeAmount(unit, unsized.low, unsized.high))
  return parts
}

// A line naming salt and pepper both, as "salt and freshly ground black pepper"
const SALT_AND_PEPPER =
  /^((?:kosher |sea |fine |table |coarse )?salt) (?:and|&) ((?:ground |cracked )?(?:black )?pepper)$/i

// A unit before the name, as in "sprigs of thyme" or "pinch of salt"
const LEADING_UNIT =
  /^(cloves?|heads?|stalks?|sprigs?|bunch(?:es)?|pinch(?:es)?|dash(?:es)?|handfuls?|ribs?) of (.+)$/i

const CELERY_RIBS = /^celery ribs?$/i

// The units pepper is measured in when it's black pepper, not a bell pepper
const SPOONS = new Set(['tsp', 'tbsp', 'pinch', 'dash'])

type Part = { name: string; measures: Measure[]; words?: string }

// The unit a name starts with, as in "sprigs of thyme", and the name after it
function leadingUnitOf(name: string) {
  const match = LEADING_UNIT.exec(name)
  if (!match) return
  const [, unit, rest] = match
  if (!/^ribs?$/i.test(unit)) return { unit: unitOf(unit), name: rest }
  // Ribs of celery are its stalks, but ribs of beef are what to buy
  if (/^celery$/i.test(rest)) return { unit: 'stalk', name: rest }
}

// Measures in a unit the name gave, when they have none
const inUnit = (measures: Measure[], unit: string) =>
  measures.map(measure => ({ ...measure, unit: measure.unit || unit }))

function partOf(name: string, measures: Measure[], words?: string): Part {
  // Pepper measured in spoons, or not at all, is black pepper, but counted
  // it's a bell pepper, as recipes from the UK call them
  const black =
    keyOf(name) === 'pepper' && measures.every(({ unit }) => SPOONS.has(unit))
  return { name: black ? 'black pepper' : name, measures, words }
}

/**
 * What a recipe line asks for: two things for "salt and pepper", and one
 * otherwise, with any unit its name gives, as "2 sprigs of thyme" does.
 */
function partsOf(ingredient: MealIngredient): Part[] {
  const { measures, words } = measuresOf(ingredient.quantity)
  const packaged = measures.some(
    ({ unit, size }) => PACKAGES.has(unit) || size !== '',
  )
  const name = shoppingName(ingredient.name, packaged)

  const both = SALT_AND_PEPPER.exec(name)
  if (both) {
    const [, salt, pepper] = both
    return [salt, /^pepper$/i.test(pepper) ? 'black pepper' : pepper].map(
      part => ({ name: part, measures, words }),
    )
  }

  const leading = leadingUnitOf(name)
  if (leading) {
    const { unit } = leading
    // "Pinch of salt" with no amount is a pinch, and "a few" sprigs of thyme
    // a few sprigs
    const amounts =
      measures.length === 0 && !words
        ? [{ low: 1, high: 1, unit, size: '' }]
        : inUnit(measures, unit)
    const counted = words && `${words} ${PLURALS[unit] ?? unit}`
    return [partOf(leading.name, amounts, counted)]
  }

  // "2 celery ribs" are 2 stalks of celery
  const unitless = measures.every(measure => !measure.unit)
  if (unitless && CELERY_RIBS.test(name)) {
    return [partOf('celery', inUnit(measures, 'stalk'), words)]
  }

  // "2 garlic cloves" are 2 cloves of garlic
  const last = singular(name.split(' ').at(-1)?.toLowerCase() ?? '')
  if (unitless && name.includes(' ') && TRAILING_UNITS.has(last)) {
    const rest = name.split(' ').slice(0, -1).join(' ')
    return [partOf(rest, inUnit(measures, last), words)]
  }
  return [partOf(name, measures, words)]
}

type Line = {
  key: string
  /** What the first recipe calls it. */
  name: string
  /** The size words each recipe names it with, such as "large". */
  sizes: Set<string>
  /** The variant to buy when a recipe names it, as "Unsalted butter". */
  preferred?: string
  /** Its measures, by the family of units they add up in or else their unit. */
  measures: Map<string, Measure[]>
  words: string[]
  /** How many times it's needed without saying how much. */
  unmeasured: number
  recipes: string[]
  meals: Set<number>
}

// A sized package counts packages, so it doesn't add up with its unit
const groupOf = (measure: Measure) =>
  (measure.size ? undefined : familyOf(measure.unit)) ?? measure.unit

// The name a line shows, without sizes the recipes don't agree on: "large
// onion" and "small onions" are onions
function nameOf({ name, sizes, preferred }: Line) {
  const shown =
    preferred ??
    (sizes.size > 1
      ? name.replaceAll(SIZES, ' ').replaceAll(/\s+/g, ' ').trim()
      : name)
  return shown.charAt(0).toUpperCase() + shown.slice(1)
}

/**
 * The shopping list for meals' ingredients: one line for each thing to buy,
 * with how much of it they need altogether, A to Z. A recipe planned for two
 * meals counts twice.
 */
export function shoppingItems(ingredients: MealIngredient[]): ShoppingItem[] {
  const lines = new Map<string, Line>()

  for (const ingredient of ingredients) {
    for (const { name, measures, words } of partsOf(ingredient)) {
      const key = keyOf(name)
      if (!key) continue

      let line = lines.get(key)
      if (!line) {
        line = {
          key,
          name,
          sizes: new Set(),
          measures: new Map(),
          words: [],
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
      line.sizes.add(
        (name.match(SIZES) ?? []).map(size => size.toLowerCase()).join(' '),
      )
      if (writtenKey(name) !== key) line.preferred ??= PREFERRED.get(key)

      if (words) {
        // Words that count something, as "1 (32 oz) carton" does, are listed
        // for each recipe so none go short, and other words once
        if (/^\d/.test(words) || !line.words.includes(words)) {
          line.words.push(words)
        }
      } else if (measures.length === 0) {
        line.unmeasured++
      }
      for (const measure of measures) {
        const group = groupOf(measure)
        line.measures.set(group, [...(line.measures.get(group) ?? []), measure])
      }
    }
  }

  return [...lines.values()]
    .map(line => {
      const parts = [
        ...[...line.measures].flatMap(([group, measures]) =>
          Object.hasOwn(FAMILIES, group)
            ? writeTotal(group, measures)
            : writeCounts(measures),
        ),
        ...line.words,
      ]
      // Some recipes need it without saying how much
      if (parts.length > 0 && line.unmeasured > 0) parts.push('more')
      return {
        key: line.key,
        name: nameOf(line),
        amount: parts.join(' + '),
        recipes: line.recipes,
        meals: [...line.meals],
      }
    })
    .toSorted((a, b) =>
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
    )
}
