import { AMOUNT_WORDS, UNIT } from '@/constants/units'

// Counting words, as in "one lemon" or "a dozen eggs"
const NUMBER_WORDS =
  'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen'

// A name that starts with how many: "An egg", "Half a lemon", "Several
// sprigs of thyme", "Two eggs"
const STARTS_COUNTED = new RegExp(
  String.raw`^(?:an?|half|several|${NUMBER_WORDS})\b`,
  'i',
)
// A counting word anywhere: "Zest of one lemon"
const NUMBER_WORD = new RegExp(String.raw`\b(?:${NUMBER_WORDS})\b`, 'i')
// "to taste", "as needed", "a few"…
const AMOUNT_PHRASE = new RegExp(
  String.raw`\b(?:${AMOUNT_WORDS.join('|')})\b`,
  'i',
)
// "as per taste", "to your taste"
const TASTE = /\btaste\b/i
// What it's for: "for frying", "for deep frying", "for serving", "for the
// pan", or a garnish
const USE = new RegExp(
  [
    String.raw`\bfor (?:the )?(?:\w+ )?\w+ing\b`,
    String.raw`\bfor (?:the )?(?:pan|skillet|tin|dish|tray|griddle|wok)\b`,
    String.raw`\b(?:garnish|serving)\b`,
  ].join('|'),
  'i',
)
// A measure word used as one: "a pinch", "2 dashes", "splash of milk", but
// not "Caramel drizzle" or "Mrs. Dash seasoning"
const MEASURE_WORDS = 'pinch|dash|splash|handful|drizzle|sprinkle|knob'
const MEASURE = new RegExp(
  String.raw`\b(?:a|\d+) (?:${MEASURE_WORDS})\b|\b(?:${MEASURE_WORDS})(?:es)? of\b`,
  'i',
)
// A digit used as an amount: "Juice of 1 lime", "Tomatoes (1 can)",
// "Chicken, 2 lbs" or a fraction, but not "2% milk", "Tipo 00 flour" or
// "Chinese 5-spice powder"
const DIGIT_AMOUNT = new RegExp(
  String.raw`\bof \d|\(\s*\d|\d+(?:[.,/]\d+)?\s*${UNIT}|[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅐⅛⅜⅝⅞⅑⅒]`,
  'i',
)

const AMOUNT_RULES = [
  STARTS_COUNTED,
  NUMBER_WORD,
  AMOUNT_PHRASE,
  TASTE,
  USE,
  MEASURE,
  DIGIT_AMOUNT,
]

/**
 * Whether an ingredient says how much of it to use: an amount of its own,
 * or one in its name, as "An egg", "Zest of one lemon", "Salt, to taste",
 * "Oil for frying", "Parsley (garnish)", "splash of milk" and "Juice of 1
 * lime" have. "Optional", "if desired", "2% milk" and "Caramel drizzle"
 * aren't amounts.
 */
export function hasAmount({
  quantity,
  name,
}: {
  quantity: string
  name: string
}) {
  if (quantity.trim()) return true
  const text = name.replaceAll(/\s+/g, ' ').trim()
  return AMOUNT_RULES.some(rule => rule.test(text))
}
