import { RECIPE_LIMITS as LIMITS } from '@/constants'
import { isMethodHeading, isOnlyMethodHeading } from '@/utils/cooking-methods'
import { AMOUNT, parseIngredient } from '@/utils/parse-ingredient'
import {
  ingredientLineOf,
  isIngredientHeading,
  isListTitle,
  stepLineOf,
} from '@/utils/recipe-lines'
import type { ExtractedIngredient, ExtractedStep } from './types'

/** The ingredients and steps read from a page's text. */
export type TextRecipe = {
  ingredients: ExtractedIngredient[]
  steps: ExtractedStep[]
  /**
   * The dish's name, when a line above the ingredients is part of the
   * page's headline, as "Spiced Pumpkin Snickerdoodles" is of "Fall Hasn't
   * Started Until You've Made These Spiced Pumpkin Snickerdoodles".
   */
  title?: string
}

// A line of the page's text, and whether a blank line (or the start) is
// before it, which makes it the start of a paragraph
type Line = { text: string; startsParagraph: boolean }

/**
 * What a line is, read as part of an ingredient list: one that starts with
 * an amount, a short item without one ("Pinch of salt"), a heading that
 * names a group, the list's own title, a line with nothing to read (a lone
 * step number), or anything else, which ends the list.
 */
type Kind = 'amount' | 'item' | 'heading' | 'title' | 'blank' | 'other'

// Fewer lines with amounts than this are a sentence's worth, not a list
const MIN_AMOUNTS = 3
// Ingredients without an amount are short: "Salt and pepper, to taste"
const MAX_ITEM_LENGTH = 60
// Ingredient lines with an amount are rarely longer than this, sentences are
const MAX_AMOUNT_LINE_LENGTH = 150
// Shorter than this is a name or a link, not something to do
const MIN_STEP_LENGTH = 25

// Ends a sentence: "Bake.", "Enjoy!", and a quote or bracket after one
const SENTENCE_END = /[.!?…]["'”’)\]]*$/
// A step ends a sentence, or a note in brackets: "… (about 2 tablespoons)"
const STEP_END = /(?:[.!?…]["'”’]*|[)\]])$/
// A step's number on a line of its own: "1", "2." or "Step 3"
const STEP_NUMBER = /^(?:step\s*)?\d{1,3}[.:)]?$/i
// The site's, not the recipe's: "Copyright © 2024 by …"
const SITE_TEXT = /©|\bcopyright\b|\ball rights reserved\b/i
// What comes after a recipe's steps, not a group of them: "Notes",
// "Make ahead", "Nutrition facts", "You might also like"
const AFTER_STEPS = new RegExp(
  String.raw`^(?:(?:recipe|cook'?s|chef'?s)\s+)?(?:${[
    'notes?',
    'tips?',
    'storage',
    String.raw`make[- ]ahead\b.*`,
    'variations?',
    String.raw`substitutions?\b.*`,
    'serving suggestions?',
    String.raw`equipment\b.*`,
    'faqs?',
    'frequently asked questions',
    String.raw`nutrition\b.*`,
    String.raw`you (?:might|may) also like\b.*`,
    String.raw`related\b.*`,
    String.raw`more recipes\b.*`,
  ].join('|')})$`,
  'i',
)
// Written to the reader rather than the cook, as the sign-offs, sign-up
// forms and comments after a recipe are: "Tag @foodblog on Instagram",
// "Thanks for reading! Subscribe…", "See you next Sunday"
const TO_THE_READER = new RegExp(
  String.raw`(?:^|\s)@\w|\b(?:${[
    'subscri(?:be[ds]?|bing|bers?|ptions?)',
    'newsletters?',
    'comments?',
    'repl(?:y|ies|ied)',
    'rate (?:it|this|the recipe)',
    'ratings?',
    'tag (?:us|me)',
    'instagram',
    'pinterest',
    'facebook',
    'share (?:it|this|your)',
    'thank(?:s| you) for reading',
    'I made this',
    'see you next',
    'until next time',
  ].join('|')})\b`,
  'i',
)
// Who a comment is from: "Jane says:", "Sam wrote:"
const COMMENT_BYLINE = /\s(?:says|said|wrote|writes|replied|asks|asked)$/i
// Words a sentence can't end on, so a line ending on one is broken off in
// the middle of it: "… add the onion and", "Preheat the oven to"
const MID_SENTENCE_WORDS =
  'a an the and or but to of for with in on into onto at by from over until than then your its their'
const ENDS_MID_SENTENCE = new RegExp(
  String.raw`(?:[,;]|\b(?:${MID_SENTENCE_WORDS.replaceAll(' ', '|')}))$`,
)
// Words only a recipe's steps use: what's cooked in and with, how, and
// "ingredients" for them all
const COOKING_WORDS =
  'ingredients preheat oven pan pot skillet saucepan bowl whisk stir simmer boil bake roast fry sauté saute sear grill broil blend knead drain drizzle sprinkle toss melt pour chop dice mince marinate'
// What a nutrition table lists by amount: "250 calories", "12 g fat"
const NUTRIENT = new RegExp(
  String.raw`^(?:${[
    'k?cal(?:orie)?s?',
    '(?:total |saturated |trans |(?:mono|poly)?unsaturated )?fats?',
    'cholesterol',
    'sodium',
    '(?:total )?carb(?:ohydrate)?s?',
    '(?:dietary )?fib(?:er|re)',
    '(?:total |added )?sugars?',
    'protein',
  ].join('|')})\b`,
  'i',
)
// An amount with its label, as nutrition facts give them: "Protein: 5g"
const LABELLED_AMOUNT = new RegExp(
  String.raw`^[a-z][a-z ]{0,30}:\s*(?:${AMOUNT})`,
  'i',
)

function linesOf(text: string): Line[] {
  const lines: Line[] = []
  let startsParagraph = true
  for (const raw of text.split(/\r\n?|\n/)) {
    const line = raw.replaceAll(/\s+/g, ' ').trim()
    if (line) lines.push({ text: line, startsParagraph })
    startsParagraph = !line
  }
  return lines
}

const quantityOf = (text: string) => parseIngredient(text).quantity
// Measured, as "1 cup" is, rather than counted, as "4 servings" or a date is
const isMeasured = (text: string) => /\p{L}/u.test(quantityOf(text))

// Whether a line is broken off in the middle of a sentence that the next
// line goes on with: it doesn't end one, and the next starts in lower case
function runsOn(line: Line, next?: Line) {
  return (
    next !== undefined &&
    !next.startsParagraph &&
    !SENTENCE_END.test(line.text) &&
    /^\p{Ll}/u.test(next.text)
  )
}

// A list's title that starts the steps: "Instructions", "Method:"
const isStepsTitle = (text: string) =>
  isListTitle(text) && !/^ingredients/i.test(text)

function kindOf(text: string): Kind {
  if (!text || STEP_NUMBER.test(text)) return 'blank'
  if (
    quantityOf(text) &&
    text.length <= MAX_AMOUNT_LINE_LENGTH &&
    !SENTENCE_END.test(text)
  ) {
    return 'amount'
  }
  if (isListTitle(text)) return isStepsTitle(text) ? 'other' : 'title'
  if (isIngredientHeading(text)) return 'heading'
  if (
    text.length < MAX_ITEM_LENGTH &&
    !SENTENCE_END.test(text) &&
    !SITE_TEXT.test(text)
  ) {
    return 'item'
  }
  return 'other'
}

/**
 * Whether a line goes on in the paragraph before it as plain text: not
 * after a blank line, and not numbered or bulleted, a list's title, a
 * heading or an ingredient line, which start something new.
 */
function goesOnAsText(line?: Line): line is Line {
  return (
    line !== undefined &&
    !line.startsParagraph &&
    stepLineOf(line.text) === line.text &&
    !isListTitle(line.text) &&
    !isIngredientHeading(line.text) &&
    kindOf(line.text) !== 'amount' &&
    kindOf(line.text) !== 'blank'
  )
}

// "FOR THE COOKIES" reads as "For the cookies", as sections are written
function sectionName(heading: string) {
  const name = heading.replace(/\s*:$/, '')
  return /\p{Ll}/u.test(name)
    ? name
    : name.charAt(0) + name.slice(1).toLowerCase()
}

type Run = { from: number; to: number }

const isHeadingOrTitle = (kind: Kind) => kind === 'heading' || kind === 'title'
const isIngredient = (kind: Kind) => kind === 'amount' || kind === 'item'

/**
 * Where an ingredient list starts in the lines up to its first amount: at
 * the headings just before it, with any items under them ("Kosher salt"
 * after "Ingredients"). Items before any heading are the page's own, like
 * the dish's name or the date.
 */
function startOf(kinds: Kind[], from: number, firstAmount: number) {
  let line = firstAmount - 1
  while (line >= from && (kinds[line] === 'item' || kinds[line] === 'blank')) {
    line--
  }
  if (line < from || !isHeadingOrTitle(kinds[line])) return firstAmount

  while (
    line > from &&
    (isHeadingOrTitle(kinds[line - 1]) || kinds[line - 1] === 'blank')
  ) {
    line--
  }
  return line
}

/**
 * Whether a stretch reads as a recipe's ingredients: enough lines with
 * amounts, most of its lines, measured somewhere ("1 cup", not just "3
 * things to know"), and not a nutrition table's amounts.
 */
function isIngredientList(texts: string[], kinds: Kind[], { from, to }: Run) {
  const amounts: string[] = []
  let items = 0
  for (let line = from; line <= to; line++) {
    if (kinds[line] === 'amount') amounts.push(texts[line])
    if (kinds[line] === 'item') items++
  }
  const nutrients = amounts.filter(text =>
    NUTRIENT.test(parseIngredient(text).name),
  )

  return (
    amounts.length >= MIN_AMOUNTS &&
    amounts.length > items &&
    amounts.some(text => isMeasured(text)) &&
    nutrients.length * 2 <= amounts.length
  )
}

/**
 * Where a list starts whose first amount has no heading above it, when that
 * amount is the page's, like "4 servings", "5 from 12 votes" or a date: at
 * the list's title or the first heading after it. Before an "Ingredients"
 * title, lines that don't read as a list themselves are the page's. Before
 * a heading, which can follow a recipe's first ingredients ("1 lb
 * spaghetti", then "For the sauce"), only a few amounts with no measure are.
 */
function pastPageLines(texts: string[], kinds: Kind[], { from, to }: Run) {
  let next = from + 1
  while (next <= to && !isHeadingOrTitle(kinds[next])) next++
  if (next > to) return from

  const before = { from, to: next - 1 }
  const amounts = texts
    .slice(from, next)
    .filter((_, line) => kinds[from + line] === 'amount')
  const arePageLines =
    kinds[next] === 'title'
      ? !isIngredientList(texts, kinds, before)
      : amounts.length < MIN_AMOUNTS && !amounts.some(text => isMeasured(text))
  return arePageLines ? next : from
}

/**
 * Whether an ingredient list can end on a line: an ingredient, not a step's
 * start broken off in the middle of a sentence that the next line goes on
 * with, in lower case or after a short line like "Preheat the oven to", nor
 * the heading of a way to cook that starts the steps, like "Stovetop
 * Method". One that names a dish too, like "Grilled chicken", is more
 * likely the list's last ingredient.
 */
function canEndList(lines: Line[], kinds: Kind[], line: number) {
  const next = lines[line + 1]
  return (
    isIngredient(kinds[line]) &&
    !isOnlyMethodHeading(lines[line].text) &&
    !runsOn(lines[line], next) &&
    !(
      kinds[line] === 'item' &&
      ENDS_MID_SENTENCE.test(lines[line].text) &&
      goesOnAsText(next)
    )
  )
}

/**
 * Each stretch of lines that could be an ingredient list: from its first
 * heading or amount to its last ingredient, so headings after it go to the
 * steps, as do short lines at its end that a sentence goes on from.
 */
function* stretchesOf(
  lines: Line[],
  texts: string[],
  kinds: Kind[],
): Generator<Run> {
  let line = 0
  while (line < kinds.length) {
    if (kinds[line] === 'other') {
      line++
      continue
    }
    const from = line
    while (line < kinds.length && kinds[line] !== 'other') line++
    const to = line - 1

    const firstAmount = kinds.indexOf('amount', from)
    if (firstAmount === -1 || firstAmount > to) continue
    let last = to
    while (last >= firstAmount && !canEndList(lines, kinds, last)) last--
    if (last < firstAmount) continue

    const start = startOf(kinds, from, firstAmount)
    yield {
      from:
        start === firstAmount
          ? pastPageLines(texts, kinds, { from: start, to: last })
          : start,
      to: last,
    }
  }
}

function ingredientsOf(texts: string[], kinds: Kind[], { from, to }: Run) {
  const ingredients: ExtractedIngredient[] = []
  let section: string | undefined
  for (let line = from; line <= to; line++) {
    if (kinds[line] === 'heading') section = sectionName(texts[line])
    if (isIngredient(kinds[line])) {
      ingredients.push(
        section ? { text: texts[line], section } : { text: texts[line] },
      )
    }
  }
  return ingredients.slice(0, LIMITS.ingredients)
}

/**
 * The text from a line on, a paragraph or line at a time. Lines broken in
 * the middle of a sentence, where one doesn't end a sentence and the next
 * starts in lower case, are joined back together with a space.
 */
function piecesFrom(lines: Line[], from: number): Line[] {
  const pieces: Line[] = []
  let piece: Line | undefined
  for (let index = from; index < lines.length; index++) {
    const line = lines[index]
    piece = piece ? { ...piece, text: `${piece.text} ${line.text}` } : line
    if (!runsOn(line, lines[index + 1])) {
      pieces.push(piece)
      piece = undefined
    }
  }
  return pieces
}

/**
 * Whether text is mostly amounts, like "1 cup flour, 2 eggs, 1 cup milk." or
 * "Calories: 250, Fat: 10g, Protein: 5g.", rather than something to do.
 */
function isAmountList(text: string) {
  const parts = text
    .replace(/[.!?…]+$/, '')
    .split(/[,;|•·]/)
    .map(part => part.trim().replace(/^(?:and|or|plus)\s+/i, ''))
    .filter(Boolean)
  const amounts = parts.filter(
    part => quantityOf(part) || LABELLED_AMOUNT.test(part),
  )
  return parts.length >= MIN_AMOUNTS && amounts.length >= parts.length * 0.8
}

// Something to do, not the site's, the reader's, or an ingredient line
// such as "2 cups blueberries (fresh or frozen)"
function isStep(text: string) {
  return (
    text.length >= MIN_STEP_LENGTH &&
    text.length <= LIMITS.step &&
    STEP_END.test(text) &&
    !SITE_TEXT.test(text) &&
    !TO_THE_READER.test(text) &&
    kindOf(text) !== 'amount' &&
    !isAmountList(text)
  )
}

/**
 * Whether text that doesn't read as a step is the start of one, broken off
 * where pasted text was wrapped before a number or a capital rather than in
 * lower case ("Preheat the oven to" and "350°F. Line…"): it ends with a
 * comma or a word a sentence can't end on, or in lower case before a
 * number, and the next piece goes on in its paragraph as plain text.
 */
function goesOnIn(text: string, next?: Line) {
  return (
    goesOnAsText(next) &&
    (ENDS_MID_SENTENCE.test(text) ||
      (/\p{Ll}$/u.test(text) && /^[\d\p{No}]/u.test(next.text)))
  )
}

/**
 * Whether a line is a way to cook's heading, with or without a colon:
 * "Stovetop Method", "INSTANT POT", "Slow Cooker Version". Before the steps
 * start, one that names a dish too starts them, as "Slow Cooker Tomato
 * Soup" does, unless it reads as a step, as "Line a baking sheet with foil
 * (or a mat)" does. Once they've started, one that names a dish too more
 * likely starts what comes after the recipe, as "How to Store Instant Pot
 * Chicken" or "More Instant Pot Recipes" does, and so does a step with a
 * way's label, like "Slow cooker: cook on low".
 */
const isMethodTitle = (text: string, started: boolean) =>
  isOnlyMethodHeading(text) ||
  (!started && !isStep(text) && isMethodHeading(text))

/**
 * The section a heading among the steps starts, like "For the glaze". Once
 * the steps have started, a heading in capitals more likely starts what
 * comes after the recipe, so only "For the …" and "Make the glaze:" do, and
 * a way to cook's heading, which starts its own steps wherever it is.
 */
function stepSectionOf(text: string, started: boolean) {
  const name = text.replace(/:$/, '')
  const method = isMethodTitle(text, started)
  if (
    !(method || isIngredientHeading(text)) ||
    AFTER_STEPS.test(name) ||
    COMMENT_BYLINE.test(name) ||
    TO_THE_READER.test(name)
  ) {
    return
  }
  if (started && !method && !/^(?:for|to)\s|:$/i.test(text)) return
  return sectionName(text)
}

/**
 * The steps that follow an ingredient list, up to the first paragraph that
 * isn't one: an author's name, "Buy It", a copyright line, a footer, a
 * sign-off or comment, a heading such as "Notes" or "You might also like",
 * or another list of ingredients.
 */
function stepsFrom(lines: Line[], from: number): ExtractedStep[] {
  const pieces = piecesFrom(lines, from)
  const steps: ExtractedStep[] = []
  let section: string | undefined
  for (let index = 0; index < pieces.length; index++) {
    let text = stepLineOf(pieces[index].text)
    if (!text || STEP_NUMBER.test(text) || isStepsTitle(text)) continue
    if (isListTitle(text)) break

    const heading = stepSectionOf(text, steps.length > 0)
    if (heading) {
      section = heading
      continue
    }
    while (!isStep(text) && goesOnIn(text, pieces[index + 1])) {
      index++
      text = `${text} ${pieces[index].text}`
    }
    if (!isStep(text)) break

    steps.push(section ? { text, section } : { text })
    if (steps.length === LIMITS.steps) break
  }
  return steps
}

// A word as it's compared, without a plural's ending: "tomato" for
// "tomatoes", and "berr" for both "berries" and "berry"
const stemOf = (word: string) => word.replace(/(?:ies|es|s|e|y)$/, '')

const wordsOf = (text: string) =>
  (text.toLowerCase().match(/\p{L}+/gu) ?? []).map(word => stemOf(word))

// What an ingredient is: the last word of its name, before what's said
// about it, like "butter" for "unsalted butter, melted" or "salt" for
// "Salt and pepper, to taste"
const foodOf = (text: string) =>
  wordsOf(
    parseIngredient(text).name.split(/[,(]|\s(?:and|or|to|for|plus)\s/i, 1)[0],
  ).at(-1)

/**
 * Whether steps are a recipe's for these ingredients, naming one of them
 * ("Whisk the butter…"), all of them ("Combine the ingredients") or what's
 * done with them ("Simmer everything…"). A shopping list's or a product's
 * sentences after its list don't.
 */
function isAbout(steps: ExtractedStep[], ingredients: ExtractedIngredient[]) {
  const words = new Set([
    ...wordsOf(COOKING_WORDS),
    ...ingredients.map(({ text }) => foodOf(text)),
  ])
  return steps.some(({ text }) => wordsOf(text).some(word => words.has(word)))
}

// How quotes and spaces are compared, as a headline and the page's own text
// can use different apostrophes
const comparable = (text: string) =>
  text
    .toLocaleLowerCase('en')
    .replaceAll(/[‘’`]/g, "'")
    .replaceAll(/[“”]/g, '"')
    .replaceAll(/\s+/g, ' ')
    .trim()

const isWordCharacter = (character = '') => /[\p{L}\p{N}]/u.test(character)

// Whether a phrase is in a text as whole words, so "Apple Upside" isn't
// found in "Pineapple Upside-Down Cake"
function containsWords(text: string, phrase: string) {
  for (
    let at = text.indexOf(phrase);
    at !== -1;
    at = text.indexOf(phrase, at + 1)
  ) {
    const before = text[at - 1]
    const after = text[at + phrase.length]
    if (!isWordCharacter(before) && !isWordCharacter(after)) return true
  }
  return false
}

/**
 * The dish's name in the lines before the ingredients: the longest short
 * line, two words or more and not a sentence, that the headline contains
 * but isn't all of. Pages like magazines' give the dish its own line under
 * a headline that's about it.
 */
function dishNameIn(lines: Line[], before: number, headline: string) {
  const whole = comparable(headline)
  let name: string | undefined
  for (const { text } of lines.slice(0, before)) {
    const line = text.trim()
    const words = line.split(/\s+/).length
    const candidate = comparable(line)
    if (
      words >= 2 &&
      line.length <= 80 &&
      !/[.!?:]$/.test(line) &&
      candidate !== whole &&
      containsWords(whole, candidate) &&
      line.length > (name?.length ?? 0)
    ) {
      name = line
    }
  }
  return name
}

/**
 * Reads a recipe from a page's text, for pages whose markup doesn't have
 * it, without AI: its longest ingredient list, lines that mostly start with
 * an amount, under headings such as "FOR THE COOKIES", and the steps in the
 * paragraphs after it. Undefined unless there are at least 3 ingredients
 * and a step that's about them.
 */
export function readRecipeFromText(
  text: string,
  headline = '',
): TextRecipe | undefined {
  const lines = linesOf(text)
  const texts = lines.map(line => ingredientLineOf(line.text))
  const kinds = texts.map(line => kindOf(line))

  let found: TextRecipe | undefined
  let start = 0
  for (const run of stretchesOf(lines, texts, kinds)) {
    if (!isIngredientList(texts, kinds, run)) continue
    const ingredients = ingredientsOf(texts, kinds, run)
    if (found && ingredients.length <= found.ingredients.length) continue

    const steps = stepsFrom(lines, run.to + 1)
    if (steps.length > 0 && isAbout(steps, ingredients)) {
      found = { ingredients, steps }
      start = run.from
    }
  }
  if (!found || !headline.trim()) return found

  const title = dishNameIn(lines, start, headline)
  return title ? { ...found, title } : found
}
