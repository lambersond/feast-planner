import {
  afterColon,
  isAfterStepsLine,
  isBlank,
  isBulleted,
  isChatLine,
  isHeadingLine,
  isNoteLine,
  isSignOff,
  isTimeOrServingsLabel,
  leadless,
  strippedOf,
  TIME_OR_SERVINGS,
} from './line-kinds'
import { labelsOf } from './read-head'
import { UNIT } from '@/constants/units'
import { hasAmount } from '@/utils/ingredient-amount'
import { AMOUNT, parseIngredient } from '@/utils/parse-ingredient'
import {
  ingredientLineOf,
  ingredientsFromText,
  sectionName,
} from '@/utils/recipe-lines'
import type {
  HeadingContext,
  IngredientsReading,
  ListBlock,
  PastedLine,
  RecipeLabels,
} from './types'
import type { IngredientRow } from '@/utils/types'

const NUMBER_WORDS = [
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
]
const NUMBER_WORD = new RegExp(`^(${NUMBER_WORDS.join('|')})(?= )`, 'i')
// How many of a size: "1 × 400 g tin", which reads as "1 (400 g) tin"
const TIMES_SIZE = new RegExp(
  String.raw`^(\d+)\s*[x×]\s*(${AMOUNT}\s*${UNIT})\s*`,
  'i',
)
// "pinch of salt", which reads as "a pinch" of it
const UNIT_WITHOUT_A = /^(pinch|dash|handful) of\b/i
// Between a name and its amount: "Butter: 3 tbsp", "Eggs – 2", "Onion, 1"
const NAME_AND_AMOUNT = /:\s|\s[–-]\s|,\s/
// How big each is, which goes with the amount: "Eggs: 3 large"
const SIZE_WORDS = /^(?:small|medium|large|extra[- ]large|jumbo)$/i
// A note's label, which isn't an ingredient's name: "Note: to taste"
const NOT_A_NAME = /^(?:notes?|tips?)$/i
// A table's header cells, and a row of dashes under them
const INGREDIENT_CELL = /^(?:ingredients?|items?)$/i
// "Amount", "Amount (US)", "Quantity", "Measurement", "How much"
const AMOUNT_CELL =
  /^(?:amounts?|quantity|quantities|qty|measures?|measurements?|how much)\b/i
const TABLE_RULE = /^[\s|:-]+$/
// What a note under an ingredient starts with: "(optional)", "or yogurt"
const SUB_NOTE = /^(?:\(|or |optional|such as|e\.g\.)/i
const LOOSE_SUB_NOTE = /^(?:or |\()/
// A short line that can be a heading: "Filling", "For the sauce"
const MAX_HEADING_WORDS = 4
const MAX_SUB_LIST_WORDS = 2
const ENDS_SENTENCE = /[.!?,;:]$/
// A name before its amount can't be long
const MAX_NAME = 60

type Table = { ingredient: number; amount: number }

/** A line's text as an ingredient heading is compared with steps: "filling". */
export const comparedText = (line: PastedLine) =>
  strippedOf(line.text).toLowerCase()

const amountOf = (text: string) => parseIngredient(ingredientLineOf(text))

const lineHasAmount = (line?: PastedLine) =>
  line !== undefined && !line.long && hasAmount(amountOf(line.text))

const isFilled = (line: PastedLine) => !isBlank(line) && !line.rule

// The next line with something on it, going `step` lines at a time
function nearestFilled(lines: PastedLine[], from: number, step: 1 | -1) {
  for (let index = from; index >= 0 && index < lines.length; index += step) {
    if (isFilled(lines[index])) return lines[index]
  }
}

/**
 * A line with its amount after its name, the right way round: "Butter: 3
 * tbsp, melted" is 3 tbsp of "Butter, melted", and "Optional: 1/2 cup
 * walnuts" is "1/2 cup walnuts, optional". "1 - 2 tsp chili flakes" is a
 * range, left as it is (R12.6).
 */
export function amountFirst(text: string) {
  const bracketed = bracketedAmount(text)
  if (bracketed) return bracketed
  const separator = NAME_AND_AMOUNT.exec(text)
  if (!separator) return text
  const name = text.slice(0, separator.index).trim()
  const right = text.slice(separator.index + separator[0].length).trim()
  if (!isNameAlone(name)) return text

  const quantity = leadingQuantity(right)
  const comma = separator[0].startsWith(',')
  if (!quantity) {
    // "Salt: to taste" and "Butter – for the pan" say how much without one
    return !comma && hasAmount({ quantity: '', name: right })
      ? `${name}, ${right}`
      : text
  }
  const rest = right.slice(quantity.length).trim()
  if (!rest || /^[,(]/.test(rest) || SIZE_WORDS.test(rest)) {
    return withQuantity(quantity, name, rest)
  }
  return comma ? text : `${right}, ${name.toLowerCase()}`
}

// A name with no amount of its own, before its amount: "Butter", not "2
// cups flour", "For the topping" or "Note"
const isNameAlone = (name: string) =>
  name !== '' &&
  name.length <= MAX_NAME &&
  !/\d/.test(name) &&
  !/^(?:for|to)\b/i.test(name) &&
  !NOT_A_NAME.test(name)

// The quantity text starts with, read with a name, as a quantity alone has
// none: "3 tbsp" of "3 tbsp, melted"
function leadingQuantity(text: string) {
  const { quantity } = parseIngredient(`${text} x`)
  return quantity && text.startsWith(quantity) ? quantity : ''
}

// An amount before its name, and what else was said, after a comma, or
// with it, when it's how big each is: "3 large Eggs"
function withQuantity(quantity: string, name: string, rest: string) {
  const more = rest.replace(/^,\s*/, '')
  if (!more) return `${quantity} ${name}`
  if (SIZE_WORDS.test(more)) return `${quantity} ${more} ${name}`
  return more.startsWith('(')
    ? `${quantity} ${name} ${more}`
    : `${quantity} ${name}, ${more}`
}

// "Soy sauce (3 tbsp)", "Chicken breast (1 lb, diced)": an amount in
// brackets after the name
function bracketedAmount(text: string) {
  const open = text.indexOf('(')
  const close = text.indexOf(')', open)
  if (open < 1 || close === -1) return
  const name = text.slice(0, open).trim()
  const inside = text.slice(open + 1, close).trim()
  const quantity = leadingQuantity(inside)
  if (!quantity || !isNameAlone(name)) return
  const rest = [inside.slice(quantity.length), text.slice(close + 1)]
    .map(part => part.trim().replace(/^,\s*/, ''))
    .filter(Boolean)
    .join(', ')
  return withQuantity(quantity, name, rest)
}

/**
 * An ingredient line made ready to read: "One 14-ounce can" with a digit,
 * "1 × 400 g tin" as "1 (400 g) tin", its amount before its name, and
 * "pinch of salt" as "a pinch" of salt (R12.5 to R12.7).
 */
export function preparedLine(text: string) {
  const counted = text
    .replace(NUMBER_WORD, word =>
      String(NUMBER_WORDS.indexOf(word.toLowerCase()) + 1),
    )
    .replace(TIMES_SIZE, '$1 ($2) ')
  return amountFirst(counted).replace(
    UNIT_WITHOUT_A,
    (_, unit: string) => `a ${unit.toLowerCase()} of`,
  )
}

/**
 * Ingredients from lines of text, one a line, read as the format's are:
 * headings make sections, and those in capitals read in sentence case
 * (R12.8, R12.9).
 */
export function ingredientsFromLines(
  texts: string[],
  section?: string,
): IngredientRow[] {
  const prepared = texts.map(text =>
    text.endsWith(':') ? text : preparedLine(ingredientLineOf(text)),
  )
  return ingredientsFromText(prepared.join('\n'), section).map(row =>
    row.section ? { ...row, section: sectionName(row.section) } : row,
  )
}

// The cells of a table's row, from Markdown's pipes or a copy's tabs
function cellsOf(text: string) {
  const separator = text.includes('|') ? '|' : '\t'
  const cells = text.split(separator).map(cell => cell.trim())
  if (separator === '|') {
    if (cells[0] === '') cells.shift()
    if (cells.at(-1) === '') cells.pop()
  }
  return cells
}

function tableOf(line: PastedLine): Table | undefined {
  if (!line.text.includes('|') && !line.text.includes('\t')) return
  const cells = cellsOf(line.text)
  const ingredient = cells.findIndex(cell => INGREDIENT_CELL.test(cell))
  const amount = cells.findIndex(cell => AMOUNT_CELL.test(cell))
  return ingredient === -1 || amount === -1 ? undefined : { ingredient, amount }
}

// A table's row as an ingredient line: its amount, its ingredient, and the
// rest after a comma
function rowOf(line: PastedLine, table: Table) {
  const cells = cellsOf(line.text)
  const others = cells.filter(
    (cell, index) =>
      cell && index !== table.ingredient && index !== table.amount,
  )
  const amount = cells[table.amount] ?? ''
  const ingredient = cells[table.ingredient] ?? ''
  // "To taste" goes after the name, as it's no amount to read first
  const item =
    amount && !leadingQuantity(amount)
      ? [ingredient, amount.toLowerCase()].filter(Boolean).join(', ')
      : [amount, ingredient].filter(Boolean).join(' ')
  return [item, ...others].join(', ')
}

// A Markdown table's row of dashes: |---|---|
const isTableRule = (line?: PastedLine) =>
  line !== undefined &&
  line.text.includes('|') &&
  line.text.includes('-') &&
  TABLE_RULE.test(line.text)

// A Markdown table's row of dashes, or its header above them, which are no
// ingredients, even when its columns weren't recognised
const isTableFrame = (lines: PastedLine[], index: number) =>
  isTableRule(lines[index]) ||
  (lines[index].text.includes('|') && isTableRule(lines[index + 1]))

const isTableRow = (line: PastedLine) =>
  line.text.includes('|') || line.text.includes('\t')

const isShortHeading = (text: string) =>
  text.split(' ').length <= MAX_HEADING_WORDS &&
  !/[\d,]/.test(text) &&
  !ENDS_SENTENCE.test(text) &&
  !hasAmount(parseIngredient(text))

// A sub-list's title is a word or two in Title Case: "Frosting", "Cake Layers"
const isSubListTitle = (text: string) => {
  const words = text.split(' ')
  return (
    words.length <= MAX_SUB_LIST_WORDS &&
    words.every(word => /^\p{Lu}/u.test(word))
  )
}

// A short line a selection copy left of a heading, in front of the line
// with an amount after it: first in the list, before a blank line, or a
// sub-list's title in a list that starts with one
function isLeftHeading(
  lines: PastedLine[],
  index: number,
  text: string,
  context: HeadingContext,
) {
  if (!lineHasAmount(nearestFilled(lines, index + 1, 1))) return false
  const blankAfter = lines[index + 1] !== undefined && isBlank(lines[index + 1])
  return (
    blankAfter ||
    index === context.first ||
    (context.subLists &&
      isSubListTitle(text) &&
      lineHasAmount(nearestFilled(lines, index - 1, -1)))
  )
}

/**
 * The heading a line is among ingredients, if it's one: a line in bold or
 * a Markdown heading without an amount, or a short line without one before
 * a blank line and a line with one, first in the list before a line with
 * one, a sub-list's title after the first, or one the steps have too, as
 * selection copies of "**Filling**" and "### Frosting" leave. "Kosher
 * salt" in the middle of the list stays an ingredient (R12.3).
 */
function headingOf(
  lines: PastedLine[],
  index: number,
  context: HeadingContext,
): string | undefined {
  const line = lines[index]
  const text = ingredientLineOf(line.text).replace(/:$/, '')
  if (!text || parseIngredient(text).quantity) return
  if (isHeadingLine(line)) return `${text}:`
  if (isBulleted(line.text) || !isShortHeading(text)) return
  if (
    isLeftHeading(lines, index, text, context) ||
    context.stepTexts.has(comparedText(line))
  ) {
    return `${text}:`
  }
}

// What tells the headings of a list: where it starts, and whether its
// first line is a heading a selection copy left, so its sub-lists' are too
function headingContext(
  lines: PastedLine[],
  stepTexts: Set<string>,
): HeadingContext {
  const first = lines.findIndex(line => isFilled(line))
  const context = { stepTexts, first, subLists: false }
  const line = lines[first]
  return {
    ...context,
    subLists:
      line !== undefined &&
      !isHeadingLine(line) &&
      headingOf(lines, first, context) !== undefined,
  }
}

// A note under the ingredient before it: an indented sub-bullet that says
// "(optional)" or "or yogurt", or a line a selection copy left that starts
// with "or " or "("
function subNoteOf(line: PastedLine, above?: PastedLine) {
  const text = ingredientLineOf(line.text)
  const indented =
    line.indent > (above?.indent ?? 0) &&
    isBulleted(line.text) &&
    SUB_NOTE.test(text)
  return indented || (line.indent === 0 && LOOSE_SUB_NOTE.test(line.text))
    ? text
    : undefined
}

type BlockReading = {
  texts: string[]
  notes: string[]
  labels: RecipeLabels
  long: boolean
}

function notesFrom(lines: PastedLine[]) {
  return lines
    .filter(line => !isBlank(line) && !line.rule && !line.long)
    .map(line => leadless(line.text))
}

// Reading an ingredient list's lines: what's read so far, the table its
// rows are in, if any, and the line above, which a sub-note goes with
type ListState = {
  listed: PastedLine[]
  context: HeadingContext
  reading: BlockReading
  table?: Table
  above?: PastedLine
}

// An ingredient or a heading, or a note under the ingredient above it
function addItem(state: ListState, index: number) {
  const { listed, context, reading } = state
  const line = listed[index]
  const subNote = reading.texts.length > 0 && subNoteOf(line, state.above)
  if (subNote) {
    reading.texts.push(`${reading.texts.pop()}, ${subNote}`)
  } else {
    reading.texts.push(
      headingOf(listed, index, context) ?? ingredientLineOf(line.text),
    )
  }
  state.above = line
}

/**
 * Reads one line of an ingredient list: a table's row, a note, or an
 * ingredient, a heading or a note under the ingredient above. Blank lines,
 * rules, lines too long to read, chat, sign-offs and labels add nothing.
 */
function readListLine(state: ListState, index: number) {
  const { listed, reading } = state
  const line = listed[index]
  if (isBlank(line) || line.rule || line.long) return
  if (state.table && isTableRow(line)) {
    if (!TABLE_RULE.test(line.text)) {
      reading.texts.push(rowOf(line, state.table))
    }
    return
  }
  state.table = tableOf(line)
  if (state.table || isTableFrame(listed, index)) return
  if (isNoteLine(line)) {
    reading.notes.push(leadless(line.text))
    return
  }
  if (
    !isTimeOrServingsLabel(line, true) &&
    !isChatLine(line) &&
    !isSignOff(line)
  ) {
    addItem(state, index)
  }
}

// The notes an "Equipment" or "Notes" heading that ends a list starts:
// what it says after its colon, and the lines under it
function afterStepsNotes(lines: PastedLine[], end: number) {
  const heading = afterColon(lines[end])
  return [...(heading ? [heading] : []), ...notesFrom(lines.slice(end + 1))]
}

/**
 * Reads one ingredient list's lines into lines of text to read, the notes
 * among them, and the time and servings labels with a colon. An "Equipment"
 * or "Notes" heading ends the list, and its lines are notes (R12.1 to
 * R12.4).
 */
function readBlock(lines: PastedLine[], stepTexts: Set<string>): BlockReading {
  const end = lines.findIndex(line => isAfterStepsLine(line))
  const listed = end === -1 ? lines : lines.slice(0, end)
  const state: ListState = {
    listed,
    context: headingContext(listed, stepTexts),
    reading: {
      texts: [],
      notes: [],
      labels: labelsOf(
        listed.filter(line => isTimeOrServingsLabel(line, true)),
        TIME_OR_SERVINGS,
      ),
      long: listed.some(line => line.long),
    },
  }
  for (const index of listed.keys()) readListLine(state, index)

  const { reading } = state
  // A heading with no ingredients under it is the steps' own, as "## Steps
  // to Follow" is
  while (reading.texts.at(-1)?.endsWith(':')) reading.texts.pop()
  if (end !== -1) reading.notes.push(...afterStepsNotes(lines, end))
  return reading
}

/**
 * Reads a recipe's ingredient lists into rows, each list in its own
 * section when it names one, with the notes and labels found among them
 * (R12). `stepTexts` are the steps' lines in lower case, which tell a
 * heading the steps share.
 */
export function readIngredients(
  blocks: ListBlock[],
  stepTexts: Set<string>,
): IngredientsReading {
  const result: IngredientsReading = {
    rows: [],
    notes: [],
    labels: {},
    long: false,
  }
  for (const block of blocks) {
    const reading = readBlock(block.lines, stepTexts)
    result.rows.push(...ingredientsFromLines(reading.texts, block.section))
    result.notes.push(...reading.notes)
    result.labels = { ...reading.labels, ...result.labels }
    result.long ||= reading.long
  }
  return result
}
