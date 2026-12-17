import { blankLine, cleanLines } from './clean-lines'
import { EXAMPLE_INTRO, MIN_STEP, PROMPT_FIRST, PROMPT_LAST } from './constants'
import {
  chatTitleOf,
  isBlank,
  isChatLine,
  isEndLine,
  isHeadingLine,
  isNumbered,
  isSignOff,
  isStartLine,
  labelOf,
  listTitleOf,
  looksLikeTitle,
  promptKey,
  strippedOf,
} from './line-kinds'
import { normalizeText, rejoinLines } from './normalize-text'
import { RECIPE_PROMPT } from './recipe-prompt'
import { PAGE_LIMITS } from '@/constants'
import { findLink } from '@/utils/find-link'
import { parseIngredient } from '@/utils/parse-ingredient'
import {
  hasSeveralLines,
  ingredientLineOf,
  stepLineOf,
} from '@/utils/recipe-lines'
import type {
  FoundRecipe,
  FoundRecipes,
  ListBlock,
  ListStart,
  PastedLine,
} from './types'

// Prompt lines in a row that are the prompt, not lines that happen to match
const MIN_PROMPT_RUN = 3
// An ingredient without an amount is short: "Salt and pepper, to taste"
const MAX_ITEM = 60
// Ingredient lines are rarely longer than this; sentences are
const MAX_INGREDIENT_LINE = 150
// Lines with amounts in a row that start a list
const MIN_AMOUNTS = 2
// What follows a number that isn't an ingredient: "4 servings", "10 minutes"
const NOT_INGREDIENT =
  /^(?:servings?|portions?|people|minutes?|mins?|hours?|hrs?)\b/i
// A link on a line of its own
const LINK_LINE = /^(?:https?:\/\/|www\.)\S+$/i

const indexesOf = (lines: PastedLine[], test: (line: PastedLine) => boolean) =>
  lines.flatMap((line, index) => (test(line) ? [index] : []))

function indexFrom(
  lines: PastedLine[],
  from: number,
  test: (line: PastedLine) => boolean,
) {
  for (let index = from; index < lines.length; index++) {
    if (test(lines[index])) return index
  }
  return -1
}

// The prompt's lines, prepared as pasted lines are, without its example of
// the format, whose lines are a recipe's
function promptKeysOf() {
  const keys = new Set<string>()
  let inExample = false
  for (const line of rejoinLines(cleanLines(normalizeText(RECIPE_PROMPT)))) {
    if (isStartLine(line)) inExample = true
    if (!inExample && !isBlank(line)) keys.add(promptKey(line.match))
    if (isEndLine(line)) inExample = false
  }
  return keys
}

const PROMPT_KEYS = promptKeysOf()
const isPromptLine = (line: PastedLine) =>
  PROMPT_KEYS.has(promptKey(line.match))
const isKey = (line: PastedLine, marker: string) =>
  promptKey(line.match) === promptKey(marker)

function nearestAbove(lines: PastedLine[], index: number) {
  for (let above = index - 1; above >= 0; above--) {
    if (!isBlank(lines[above])) return lines[above]
  }
}

// The prompt's example of the format: from a start line just after the
// prompt's line that says it's an example, to its end line or the next
// start line
function markExamples(lines: PastedLine[], drop: boolean[]) {
  for (const start of indexesOf(lines, isStartLine)) {
    const above = nearestAbove(lines, start)
    if (!above || !isKey(above, EXAMPLE_INTRO)) continue
    let index = start
    while (index < lines.length) {
      drop[index] = true
      if (isEndLine(lines[index])) break
      index++
      if (index < lines.length && isStartLine(lines[index])) break
    }
  }
}

// From the prompt's first line to its last, when both are there, in one
// pass however many times its first line comes
function markSpans(lines: PastedLine[], drop: boolean[]) {
  let first = -1
  for (const [index, line] of lines.entries()) {
    if (first === -1 && isKey(line, PROMPT_FIRST)) first = index
    if (first === -1 || !isKey(line, PROMPT_LAST)) continue
    for (let at = first; at <= index; at++) drop[at] = true
    first = -1
  }
}

// Runs of 3 or more of the prompt's lines, blank lines between them or not
function markRuns(lines: PastedLine[], drop: boolean[]) {
  let run: number[] = []
  let prompt = 0
  const endRun = () => {
    if (prompt >= MIN_PROMPT_RUN) {
      for (let index = run[0]; index <= run.at(-1)!; index++) {
        drop[index] = true
      }
    }
    run = []
    prompt = 0
  }

  for (const [index, line] of lines.entries()) {
    if (isBlank(line)) continue
    if (isPromptLine(line)) {
      run.push(index)
      prompt++
    } else if (drop[index]) {
      run.push(index)
    } else {
      endRun()
    }
  }
  endRun()
}

/**
 * Takes our prompt out of what was pasted: runs of 3 or more of its lines,
 * all of it from its first line to its last, and its example of the format
 * (R8). A line of it on its own stays, as chat, and a prompt cut short
 * never takes the recipe after it with it.
 */
export function removePrompt(lines: PastedLine[]) {
  const drop = lines.map(() => false)
  markExamples(lines, drop)
  markSpans(lines, drop)
  markRuns(lines, drop)
  if (!drop.includes(true)) return { lines, removed: false }

  // Each stretch taken out leaves a blank line, so what's around it stays apart
  const kept: PastedLine[] = []
  for (const [index, line] of lines.entries()) {
    if (!drop[index]) kept.push(line)
    else if (index === 0 || !drop[index - 1]) kept.push(blankLine())
  }
  return { lines: kept, removed: true }
}

// Whether a line has an amount, as an ingredient does: "2 cups flour",
// not "4 servings" or a step's number
function hasQuantity(line: PastedLine) {
  if (line.long || line.text.length > MAX_INGREDIENT_LINE || labelOf(line)) {
    return false
  }
  const { quantity, name } = parseIngredient(ingredientLineOf(line.text))
  return quantity !== '' && !NOT_INGREDIENT.test(name)
}

// A short line without an amount, as "Kosher salt" is in a list
const isShortItem = (line: PastedLine) =>
  line.text.length <= MAX_ITEM &&
  !/[.!?]$/.test(line.text) &&
  !isChatLine(line) &&
  !isSignOff(line)

// A heading, as among ingredients: "## Filling", "**Sauce**", "For the dough:"
const isHeadingLike = (line: PastedLine) =>
  !line.long &&
  (isHeadingLine(line) || (line.text.endsWith(':') && !isChatLine(line)))

// Whether a line can be in an ingredient list without an amount of its own
const goesInList = (line: PastedLine) =>
  isBlank(line) ||
  line.rule ||
  hasQuantity(line) ||
  isHeadingLike(line) ||
  isShortItem(line)

/**
 * Where the ingredients start when no line is their title: at the first
 * run of 2 or more lines with an amount, with blank lines, headings and
 * short lines without one between them. A heading with a colon just above
 * goes with them.
 */
function ingredientsStart(lines: PastedLine[], to: number) {
  let first = -1
  let amounts = 0
  for (let index = 0; index < to; index++) {
    const line = lines[index]
    if (hasQuantity(line)) {
      if (first === -1) first = index
      amounts++
      if (amounts >= MIN_AMOUNTS) break
    } else if (first !== -1 && !goesInList(line)) {
      first = -1
      amounts = 0
    }
  }
  if (amounts < MIN_AMOUNTS) return
  while (
    first > 0 &&
    lines[first - 1].text.endsWith(':') &&
    !isChatLine(lines[first - 1]) &&
    !/\d/.test(lines[first - 1].text)
  ) {
    first--
  }
  return first
}

// Where an ingredient list ends: at the first line that can't be in one
function ingredientsEnd(lines: PastedLine[], from: number) {
  const end = indexFrom(lines, from, line => !goesInList(line))
  return end === -1 ? lines.length : end
}

const startsWithAmount = (text: string) => parseIngredient(text).quantity !== ''

/**
 * Where the steps start when no line is their title: at the first numbered
 * line after the ingredients that doesn't start with an amount or ask a
 * question, or else at the first sentence of 25 characters or more after
 * them.
 */
function stepsStart(lines: PastedLine[], from: number) {
  const end = ingredientsEnd(lines, from)
  const numbered = indexFrom(
    lines,
    end,
    line =>
      !line.long &&
      isNumbered(line.text) &&
      !line.text.endsWith('?') &&
      !startsWithAmount(stepLineOf(line.text)),
  )
  if (numbered !== -1) return numbered

  const sentence = indexFrom(
    lines,
    end,
    line =>
      /[.!]$/.test(line.text) &&
      line.text.length >= MIN_STEP &&
      !startsWithAmount(stepLineOf(line.text)) &&
      !isChatLine(line) &&
      !isSignOff(line),
  )
  return sentence === -1 ? undefined : sentence
}

function titledStarts(lines: PastedLine[]): ListStart[] {
  const whole = lines.flatMap((line, index) => {
    const title = listTitleOf(line)
    return title ? [{ index, list: title.list, title }] : []
  })
  if (whole.length > 0) return whole

  return lines.flatMap((line, index) => {
    const title = chatTitleOf(line)
    return title ? [{ index, list: title.list, title }] : []
  })
}

/**
 * Where each list starts, by its title, or, when no title says so, where
 * the ingredients' amounts and the steps start (R9, R10).
 */
function listStarts(lines: PastedLine[]): ListStart[] {
  const starts = titledStarts(lines)
  if (!starts.some(start => start.list === 'ingredients')) {
    const firstSteps = starts.find(start => start.list === 'steps')
    const at = ingredientsStart(lines, firstSteps?.index ?? lines.length)
    if (at !== undefined) starts.push({ index: at, list: 'ingredients' })
  }
  const ingredients = starts.filter(start => start.list === 'ingredients')
  if (ingredients.length > 0 && !starts.some(start => start.list === 'steps')) {
    const last = ingredients.at(-1)!
    const at = stepsStart(lines, last.title ? last.index + 1 : last.index)
    if (at !== undefined) starts.push({ index: at, list: 'steps' })
  }
  return starts.toSorted((a, b) => a.index - b.index)
}

// Recipes, by their lists: a bare Ingredients title after steps starts a
// new one, and a part's title ("Ingredients for the frosting") doesn't
function recipeGroups(starts: ListStart[]) {
  const groups: ListStart[][] = []
  let afterSteps = false
  for (const start of starts) {
    const bare = start.list === 'ingredients' && !start.title?.part
    if (groups.length === 0 || (bare && afterSteps)) {
      groups.push([start])
      afterSteps = false
    } else {
      groups.at(-1)!.push(start)
    }
    if (start.list === 'steps') afterSteps = true
  }
  return groups
}

// A line that can head a recipe: a heading, chat, or a title on its own
const headsRecipe = (line: PastedLine) =>
  isHeadingLine(line) ||
  isChatLine(line) ||
  isSignOff(line) ||
  looksLikeTitle(strippedOf(line.text))

/**
 * Where the head of a recipe after another starts: at the headings and
 * chat just above its first list, with any description under them, back
 * to the last step. So "## Cream Cheese Frosting" heads the frosting.
 */
function headStart(lines: PastedLine[], title: number, after: number) {
  let start = title
  let headed = false
  for (let index = title - 1; index > after; index--) {
    const line = lines[index]
    if (isBlank(line)) continue
    if (isNumbered(line.text) || /^[-*+•]\s/.test(line.text)) break
    if (headsRecipe(line)) {
      start = index
      headed = true
    } else if (headed) {
      break
    }
  }
  return start
}

const contentStart = (start: ListStart) =>
  start.title ? start.index + 1 : start.index

function blocksOf(
  lines: PastedLine[],
  group: ListStart[],
  end: number,
): ListBlock[] {
  // How many of each list have a title, counted once for the group
  const titles = new Map<string, number>()
  for (const start of group) {
    if (start.title) titles.set(start.list, (titles.get(start.list) ?? 0) + 1)
  }
  return group.flatMap((start, index) => {
    if (isOtherUnits(group, index)) return []
    const to = group[index + 1]?.index ?? end
    const part =
      (titles.get(start.list) ?? 0) >= 2 ? start.title?.part : undefined
    return [
      {
        list: start.list,
        section: part,
        lines: lines.slice(contentStart(start), to),
      },
    ]
  })
}

// A list of the ingredients again in other units, after one that says its
// units, with no steps between: "Ingredients (Metric)" after "Ingredients (US)"
function isOtherUnits(group: ListStart[], index: number) {
  const start = group[index]
  const before = group[index - 1]
  return (
    start.title?.units === true &&
    before?.list === 'ingredients' &&
    before.title?.units === true
  )
}

/** The recipes in some lines, each with its head and lists. */
function recipesIn(lines: PastedLine[], marked: boolean): FoundRecipe[] {
  const starts = listStarts(lines)
  if (starts.length === 0) return []
  const groups = marked ? [starts] : recipeGroups(starts)

  const heads = groups.map((group, index) => {
    if (index === 0) return 0
    const steps = groups[index - 1].findLast(start => start.list === 'steps')
    return headStart(lines, group[0].index, steps ? contentStart(steps) : 0)
  })
  return groups.map((group, index) => ({
    head: lines.slice(heads[index], group[0].index),
    servings: group.find(start => start.title?.servings)?.title?.servings,
    blocks: blocksOf(lines, group, heads[index + 1] ?? lines.length),
    marked,
    otherUnits: group.some((_start, at) => isOtherUnits(group, at)),
  }))
}

/**
 * Finds the recipe in what was pasted (R9). With our start line, the
 * recipe is from the last one to the next end line. Without one, it's
 * each run of an ingredient list and steps, up to the last end line, if
 * there is one.
 */
export function findRecipes(lines: PastedLine[]): FoundRecipes {
  const starts = indexesOf(lines, isStartLine)
  if (starts.length > 0) {
    const from = starts.at(-1)! + 1
    const end = indexFrom(lines, from, isEndLine)
    const region = lines.slice(from, end === -1 ? lines.length : end)
    const [recipe] = recipesIn(region, true)
    return {
      recipes: [recipe ?? { head: region, blocks: [], marked: true }],
      usedFormat: true,
      versions: starts.length,
    }
  }

  const end = lines.findLastIndex(line => isEndLine(line))
  const region = end === -1 ? lines : lines.slice(0, end)
  return { recipes: recipesIn(region, false), usedFormat: false, versions: 1 }
}

const isLinkLine = (line: string) => LINK_LINE.test(line)

/**
 * Whether what was pasted into the link field reads as a recipe rather than
 * a link: several lines, 4 or more of them not links, or none a link at
 * all, or a line that's a list's title. A share message such as "Check
 * out this Pin!" and its link stays a link.
 */
export function looksLikeRecipe(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
  const words = lines.filter(line => !isLinkLine(line))
  if (hasSeveralLines(text) && (words.length >= 4 || !findLink(text))) {
    return true
  }
  return cleanLines(normalizeText(text.slice(0, PAGE_LIMITS.text))).some(
    line => listTitleOf(line) !== undefined,
  )
}
