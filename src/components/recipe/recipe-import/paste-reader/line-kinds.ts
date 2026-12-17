import { straightQuotes } from './clean-lines'
import {
  CHAT_OPENERS,
  CHAT_ROLES,
  CHAT_WORDS,
  COPY_LINE,
  END_LINE,
  EXAMPLE_INTRO,
  MAX_CHAT_TITLE,
  MAX_HEADING,
  MAX_LABEL,
  META_LABELS,
  NOT_PARTS,
  NOTE_OPENERS,
  PART_STARTS,
  PROMPT_FIRST,
  PROMPT_LAST,
  SIGN_OFFS,
  START_LINE,
  STEP_VERBS,
} from './constants'
import { parseIngredient } from '@/utils/parse-ingredient'
import { isAfterStepsHeading } from '@/utils/recipe-lines'
import type {
  ListKind,
  ListTitle,
  MetaKey,
  MetaLabel,
  PastedLine,
} from './types'

// A heading's "#", and a bullet before a line, though not a list's number
const LEAD = /^(?:#{1,6}\s*|(?:[-*+]\s+|[•·▪◦●○■□➤►▸‣⁃→✓✔☑]\s*))+/
// A list's number, or a step's: "1.", "2)", "Step 3:"
const NUMBERED = /^(?:step\s*\d{1,3}\s*[.:)\-–]?|\d{1,3}[.)])\s/i
const BULLETED = /^(?:[-*+]\s|[•·▪◦●○■□➤►▸‣⁃→✓✔☑])/
// What a title ends with: "Ingredients (Serves 4):"
const TRAILING_COLON = /\s*:$/
const TRAILING_BRACKETS = /\s*\(([^()]{0,60})\)$/
// Which units a list is in: "Ingredients (US)", "Ingredients (metric)"
const UNITS = String.raw`us|u\.s\.|uk|metric|imperial|american|british|cups|grams|weights?|volume`
const UNITS_ASIDE = new RegExp(
  `^(?:${UNITS})(?: (?:units|measures?|measurements))?$`,
  'i',
)

const INGREDIENTS_TITLE =
  /^(?:ingredients?|ingredient list|(?:what )?you(?:'ll| will)? need(?: the following)?)$/
const STEPS_TITLE = new RegExp(
  `^(?:${[
    'steps',
    'method',
    'instructions',
    'directions',
    'preparation',
    'how to make(?: it)?',
    'steps to make(?: it)?',
    'step[- ]by[- ]step(?: instructions| guide| method)?',
    "let'?s cook",
    'cooking (?:steps|instructions|method)',
  ].join('|')})$`,
)

// The word that names a part's list: "Frosting ingredients", "Steps for the glaze"
const LIST_WORDS: Record<string, ListKind> = {
  ingredient: 'ingredients',
  ingredients: 'ingredients',
  steps: 'steps',
  instructions: 'steps',
  method: 'steps',
  directions: 'steps',
}
// What a part's name can't have: a number, punctuation, or servings
const NOT_IN_PART = /[\d.!?,'"]|\b(?:serves|servings|people|portions)\b/
// A part's name is a few words. Longer, the line says something else.
const MAX_PART_WORDS = 3
const MAX_TITLE_WORDS = 6

// Servings in a title: "(Serves 4)", "(for 6 people)", "for 4 servings"
const TITLE_SERVINGS = new RegExp(
  String.raw`\b(?:serves|servings?|makes|yields?|for)\s*:?\s*(\d+[^)]*)` +
    String.raw`|(\d+)\s*(?:servings?|people|portions)\b`,
  'i',
)
const CHAT_SERVINGS = /\bfor (\d+) (?:people|servings|portions)\b/i
const CHAT_INGREDIENTS = /ingredients|you(?:'ll| will)? need|what you need/
const CHAT_STEPS =
  /instructions|steps|method|directions|how to make|to make it|let's cook/

const ROLE_LINE = new RegExp(`^(?:${CHAT_ROLES}) said:?$`, 'i')
// "And here's the spicy version:", "Now here is", "Also, below is"
const CHAT_LEAD = String.raw`(?:(?:and|now|also|so|ok(?:ay)?),?\s+)?`
const CHAT_START = new RegExp(
  String.raw`^(?:${CHAT_LEAD}(?:${CHAT_OPENERS})|(?:${CHAT_WORDS})(?:[!,.:–—]|\s+[-–—]|$)|(?:${CHAT_ROLES}) said:?$)`,
  'i',
)
const SIGN_OFF = new RegExp(String.raw`^(?:${SIGN_OFFS})\b`, 'i')
const NOTE_OPENER = new RegExp(`^(?:${NOTE_OPENERS})`, 'i')
const NOTE_LINE =
  /^(?:notes?|tips?|storage|make-ahead|variations?|substitutions?)\s*:\s+\S/i
const STILL_MISSING = /^(?:still )?missing\s*:\s*(.*)$/i
const NOTHING = /^(?:none|nothing|n\/a|-|–|—)\.?$/i

/** The time and servings labels, which some places read alone. */
export const TIME_OR_SERVINGS = new Set<MetaKey>([
  'servings',
  'prep',
  'cook',
  'total',
])

// A label and its colon, or a time or servings label and its number, as
// "Serves 4" is. "About 30 minutes" is no description.
const labelPattern = (key: MetaKey, words: string) => ({
  colon: new RegExp(String.raw`^(?:${words})\s*:\s*(.*)$`, 'i'),
  number: TIME_OR_SERVINGS.has(key)
    ? new RegExp(
        String.raw`^(?:${words})\s+((?:about |around |approximately |up to )?\d.*)$`,
        'i',
      )
    : undefined,
})
const LABELS = Object.entries(META_LABELS).map(([key, words]) => ({
  key: key as MetaKey,
  ...labelPattern(key as MetaKey, words),
}))

// Short words Title Case leaves in lower case: "Spaghetti and Meatballs"
const SMALL_WORDS = new Set([
  'a',
  'an',
  'and',
  'as',
  'at',
  'de',
  'for',
  'in',
  'la',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
  '&',
])

/** A line's text without its "#" or bullet. */
export const leadless = (text: string) => text.replace(LEAD, '')

/** What a line says after its label's colon, if anything: "Equipment: a 9x13-inch dish". */
export const afterColon = (line: PastedLine) =>
  leadless(line.text).split(':').slice(1).join(':').trim()

/**
 * A line as it's compared with headings and titles: without its "#" or
 * bullet, a colon after it, or a short aside in brackets after it.
 */
export function strippedOf(text: string) {
  return leadless(text)
    .replace(TRAILING_COLON, '')
    .replace(TRAILING_BRACKETS, '')
    .replace(TRAILING_COLON, '')
    .trim()
}

/** A prompt's line as it's compared: lower case, without its bullet or number. */
export const promptKey = (text: string) =>
  straightQuotes(text)
    .toLowerCase()
    .replace(/^(?:[-*+•]|\d{1,3}[.)])\s+/, '')
    .replaceAll(/\s+/g, ' ')
    .trim()

const MARKER_KEYS = new Set(
  [PROMPT_FIRST, PROMPT_LAST, EXAMPLE_INTRO, COPY_LINE].map(marker =>
    promptKey(marker),
  ),
)

export const isBlank = (line: PastedLine) => !line.text && !line.rule
export const isNumbered = (text: string) => NUMBERED.test(text)
export const isBulleted = (text: string) => BULLETED.test(text)

/** A heading in Markdown: "## Sauce", or a line all in bold. */
export const isHeadingLine = (line: PastedLine) =>
  line.bold || /^#{1,6}\s/.test(line.text)

/** Whether a line is the format's start line: "Feast Planner recipe v1". */
export const isStartLine = (line: PastedLine) =>
  !line.long && START_LINE.test(leadless(line.match))

/** Whether a line is the format's end line: "End of recipe". */
export const isEndLine = (line: PastedLine) =>
  !line.long &&
  line.text.length <= MAX_HEADING &&
  END_LINE.test(leadless(line.match))

/** Whether a line is one of the prompt's markers on its own, as chat. */
export const isMarkerLine = (line: PastedLine) =>
  MARKER_KEYS.has(promptKey(line.match))

// Sentence case, as sections are named: "Dry Ingredients" is "Dry ingredients"
const sentenceCase = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1).toLowerCase()

type PartWords = { list: ListKind; words: string[]; forThe: boolean }

// The list and the name a part's title gives: "Ingredients for the
// frosting" and "Frosting ingredients" both name the frosting
function partWordsOf(bare: string): PartWords | undefined {
  const words = bare.split(' ')
  const first = LIST_WORDS[words[0]]
  if (first && words[1] === 'for' && words.length > 2) {
    return {
      list: first,
      words: words.slice(words[2] === 'the' ? 3 : 2),
      forThe: true,
    }
  }
  const last = LIST_WORDS[words.at(-1) ?? '']
  return last && words.length > 1
    ? { list: last, words: words.slice(0, -1), forThe: false }
    : undefined
}

// Whether a part's name names a part, rather than being one of a list's
// titles, as "Main ingredients", "Ingredients for 4 servings" and "Here
// are the ingredients" are
function namesPart(words: string[]) {
  const name = words.join(' ')
  return (
    words.length > 0 &&
    words.length <= MAX_PART_WORDS &&
    !NOT_IN_PART.test(name) &&
    !PART_STARTS.has(words[0]) &&
    !NOT_PARTS.has(name)
  )
}

// Words with an amount, as an ingredient a renderer joined to a list's
// title has: "1 tbsp olive oil Steps"
function isMeasured(words: string[]) {
  const text = words.join(' ')
  return /\d/.test(text) || parseIngredient(text).quantity !== ''
}

// Whether a title says which units its list is in: "Ingredients (US)"
function unitsOf(line: PastedLine) {
  const aside = TRAILING_BRACKETS.exec(
    leadless(line.match).replace(TRAILING_COLON, ''),
  )?.[1]
  return aside !== undefined && UNITS_ASIDE.test(aside.trim())
}

function servingsInTitle(text: string) {
  const match = TITLE_SERVINGS.exec(text)
  return (match?.[1] ?? match?.[2])?.trim()
}

/**
 * The list a line is the title of, if it's one: "Ingredients", "Method:",
 * "## Instructions", "**Ingredients (Serves 4):**", or a part's, such as
 * "Frosting ingredients" or "Steps for the glaze". A part's title names a
 * section, and a title that only looks like one, as "Main ingredients"
 * does, is a list's title. A line that says what to do, as "Mix the dry
 * ingredients" does, an ingredient joined to a title, as "1 tbsp oil
 * Steps" is, or a list's number, is no title (R10).
 */
export function listTitleOf(line: PastedLine): ListTitle | undefined {
  if (line.long || line.text.length > MAX_HEADING || isNumbered(line.text)) {
    return
  }
  // A heading can say it louder: "## Let's Cook!"
  const shown = isHeadingLine(line)
    ? strippedOf(line.match).replace(/!+$/, '')
    : strippedOf(line.match)
  const bare = shown.toLowerCase().replaceAll(/\s+/g, ' ')
  const servings = servingsInTitle(leadless(line.match))
  if (INGREDIENTS_TITLE.test(bare)) {
    return unitsOf(line)
      ? { list: 'ingredients', units: true }
      : { list: 'ingredients', servings }
  }
  if (STEPS_TITLE.test(bare)) return { list: 'steps' }
  // "Storage instructions" come after the steps, as notes
  if (isAfterStepsHeading(shown)) return

  const part = partWordsOf(bare)
  if (
    !part ||
    STEP_VERBS.has(part.words[0]) ||
    part.words.length > MAX_TITLE_WORDS ||
    (!part.forThe && isMeasured(part.words))
  ) {
    return
  }
  if (!namesPart(part.words)) return { list: part.list, servings }
  const name = part.forThe
    ? `For the ${part.words.join(' ')}`
    : sentenceCase(shown)
  return { list: part.list, part: name }
}

/**
 * The list a chat line is the title of, used when no line is a list's own
 * title: "Here's what you'll need for 4 people:" or "Here's how to make
 * it:" (R9).
 */
export function chatTitleOf(line: PastedLine): ListTitle | undefined {
  if (line.long || line.text.length > MAX_CHAT_TITLE) return
  if (!line.match.endsWith(':')) return
  const text = line.match.toLowerCase()
  const servings = CHAT_SERVINGS.exec(text)?.[1]
  if (CHAT_INGREDIENTS.test(text)) return { list: 'ingredients', servings }
  if (CHAT_STEPS.test(text)) return { list: 'steps' }
}

/** Whether a line is a heading for what comes after a recipe's steps: "Notes", "Equipment". */
export const isAfterStepsLine = (line: PastedLine) =>
  !line.long &&
  line.text.length <= MAX_HEADING &&
  isAfterStepsHeading(strippedOf(line.match))

/** Whether a line is a note with its label: "Tip: Use cold butter." */
export const isNoteLine = (line: PastedLine) =>
  !line.long && NOTE_LINE.test(leadless(line.match))

/** Whether a label's value says there's nothing: "None", "N/A", "-". */
export const saysNothing = (value: string) => NOTHING.test(value.trim())

const missingItems = (value: string) =>
  value
    .split(/[,;]/)
    .map(item => item.trim())
    .filter(item => item && !saysNothing(item))

/**
 * What a "Still missing:" line says is missing, as a list, or undefined
 * when the line isn't one. As a title, the list comes after it.
 */
export function stillMissingOf(line: PastedLine): string[] | undefined {
  if (line.long || line.text.length > MAX_LABEL) return
  const match = STILL_MISSING.exec(leadless(line.match))
  return match ? missingItems(match[1]) : undefined
}

/** The items of a list under "Still missing:", one a line. */
export const missingItemsOf = (line: PastedLine) =>
  missingItems(leadless(line.match))

/**
 * The label a line is and its value: "Servings: 4", "Serves 4", "Prep
 * time: 10 minutes", "Labels: dinner, pasta" (R10).
 */
export function labelOf(line: PastedLine): MetaLabel | undefined {
  if (line.long || line.text.length > MAX_LABEL) return
  const text = leadless(line.match)
  for (const { key, colon, number } of LABELS) {
    const match = colon.exec(text) ?? number?.exec(text)
    if (match) return { key, value: match[1].trim() }
  }
}

/** Whether a line is a label with its colon, of servings or a time. */
export function isTimeOrServingsLabel(line: PastedLine, colon = false) {
  const label = labelOf(line)
  if (!label || !TIME_OR_SERVINGS.has(label.key)) return false
  return !colon || leadless(line.match).includes(':')
}

/**
 * Whether a line is the assistant talking rather than the recipe: "Here's
 * your recipe:", "Sure!", "ChatGPT said:", or one of the prompt's markers
 * on its own. "Perfect Roast Chicken" is a title, not chat.
 */
export const isChatLine = (line: PastedLine) =>
  !line.long && (CHAT_START.test(leadless(line.match)) || isMarkerLine(line))

/** Whether a line says who said what follows, in a copied chat: "ChatGPT said:". */
export const isRoleLine = (line: PastedLine) =>
  !line.long && ROLE_LINE.test(leadless(line.match))

/** Whether a line signs off, as "Enjoy!" or a question does, when it's not a step. */
export function isSignOff(line: PastedLine) {
  if (line.long || isNumbered(line.text)) return false
  const text = leadless(line.match)
  return SIGN_OFF.test(text) || text.endsWith('?')
}

/** Whether a line starts as notes after a recipe do: "This also works with trout." */
export const isNoteOpener = (line: PastedLine) =>
  !line.long && NOTE_OPENER.test(leadless(line.match))

const isCapitalized = (word: string) => /^\P{L}*\p{Lu}/u.test(word)

/**
 * Whether text reads as a title: short, most of its words in Title Case,
 * and not a sentence: "Lemon Garlic Shrimp". Small words and words with a
 * digit, as "350°F" is, don't count.
 */
export function looksLikeTitle(text: string) {
  if (text.length > MAX_HEADING || /[.!?:]$/.test(text)) return false
  const words = text
    .split(' ')
    .filter(
      word => /\p{L}/u.test(word) && !/\d/.test(word) && !SMALL_WORDS.has(word),
    )
  const capitals = words.filter(word => isCapitalized(word)).length
  return capitals > 0 && capitals * 2 > words.length
}

/** Whether a word reads as part of a title: "Chicken", "Stir-Fry", "and". */
export const isTitleWord = (word: string, inside: boolean) =>
  isCapitalized(word) || (inside && SMALL_WORDS.has(word))
