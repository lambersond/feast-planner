import { checkPastedRecipe } from './check-pasted-recipe'
import { cleanLines } from './clean-lines'
import { findRecipes, removePrompt } from './find-recipe'
import { recipeFromJson } from './from-json'
import { isBlank, isChatLine, isSignOff, saysNothing } from './line-kinds'
import { combinedChoiceLabel, untitledChoiceLabel } from './messages'
import { normalizeText, rejoinLines, unflatten } from './normalize-text'
import { comparedText, readIngredients } from './pasted-ingredients'
import { readSteps } from './pasted-steps'
import { readHead } from './read-head'
import { PAGE_LIMITS, RECIPE_LIMITS } from '@/constants'
import { UNIT } from '@/constants/units'
import { isAssistantChatLink } from '@/utils/chat-link'
import { findLink } from '@/utils/find-link'
import { parseDuration } from '@/utils/parse-duration'
import { addTags, normalizeTag } from '@/utils/tags'
import type {
  ChoiceReading,
  FoundRecipe,
  PastedLine,
  PasteFacts,
  PasteReading,
  PasteWarning,
  ProblemReading,
  RecipeParts,
  RecipeReading,
} from './types'
import type { RecipeInput } from '@/schemas/recipe-schema'

// Links in what was pasted, to tell one to a chat
const LINKS = /https?:\/\/[^\s"'<>)\]]+/gi
// The first whole number, and a unit after it, if any: "Makes about 1 cup"
const FIRST_NUMBER = /\d+/
// "2 dozen cookies", which is 24
const DOZEN_AFTER = /^\s*dozen\b/i
const UNIT_AFTER = new RegExp(
  String.raw`^\s*(?:\d+\s*\/\s*\d+\s*)?${UNIT}`,
  'i',
)

// What's known of a recipe that came as data, such as JSON, rather than
// text: none of a paste's signs, which only text can give
const FROM_DATA: PasteFacts = {
  usedFormat: false,
  chatLink: false,
  asking: false,
  promptRemoved: false,
  onlyChat: false,
  longLine: false,
  warnings: [],
}

const NO_PARTS: RecipeParts = {
  title: '',
  description: '',
  notes: [],
  labels: [],
  ingredients: [],
  steps: [],
  stillMissing: [],
  warnings: [],
  long: false,
}

/**
 * How many a recipe serves from what it says: its first whole number, as
 * "Serves 4" and "8 pancakes" have, or 12 times it in dozens, but not an
 * amount, as "Makes about 1 cup" is, up to 1,000 (R14).
 */
export function servingsOf(value?: string | number) {
  if (typeof value === 'number') {
    return Math.min(Math.max(Math.trunc(value), 0), RECIPE_LIMITS.servings)
  }
  const match = FIRST_NUMBER.exec(value ?? '')
  if (!match || !value) return 0
  const after = value.slice(match.index + match[0].length)
  if (UNIT_AFTER.test(after)) return 0
  const count = Number(match[0]) * (DOZEN_AFTER.test(after) ? 12 : 1)
  return Math.min(count, RECIPE_LIMITS.servings)
}

/**
 * A recipe's labels, as it was given them, once each (R14). The review adds
 * "ai drafted" before them for an answer in our format.
 */
export function tagsOf(labels: string[]) {
  const given = labels
    .flatMap(label => label.split(/[,;]/))
    .filter(label => !saysNothing(label))
    .map(label => normalizeTag(label))
    .filter(label => label && label.length <= RECIPE_LIMITS.tag)
  return addTags([], given)
}

// A description with the assistant's notes after it, as long as it can be
function withNotes(description: string, notes: string[]) {
  const text =
    notes.length > 0
      ? [description, `Notes: ${notes.join(' ')}`].filter(Boolean).join('\n\n')
      : description
  return text.slice(0, RECIPE_LIMITS.description)
}

/** The recipe a paste's parts make, and the warnings they give (R14). */
function recipeOf(parts: RecipeParts) {
  const recipe: RecipeInput = {
    title: parts.title,
    description: withNotes(parts.description, parts.notes),
    sourceUrl: '',
    sourceName: '',
    imageUrl: '',
    prepTime: parseDuration(parts.prepTime) ?? 0,
    cookTime: parseDuration(parts.cookTime) ?? 0,
    totalTime: parseDuration(parts.totalTime) ?? 0,
    calories: 0,
    servings: servingsOf(parts.servings),
    tags: tagsOf(parts.labels),
    ingredients: parts.ingredients,
    steps: parts.steps,
    public: false,
  }
  const warnings: PasteWarning[] = [
    ...parts.warnings,
    ...(parts.notes.length > 0
      ? [{ code: 'notes-in-description' } as const]
      : []),
    ...(parts.stillMissing.length > 0
      ? [{ code: 'still-missing', names: parts.stillMissing } as const]
      : []),
  ]
  return { recipe, warnings }
}

/** Reads a recipe found in the lines into its parts (R11 to R13). */
function partsOf(found: FoundRecipe): RecipeParts {
  const head = readHead(found.head)
  const ingredientBlocks = found.blocks.filter(
    block => block.list === 'ingredients',
  )
  const stepBlocks = found.blocks.filter(block => block.list === 'steps')
  const stepTexts = new Set(
    stepBlocks.flatMap(block =>
      block.lines
        .filter(line => !isBlank(line))
        .map(line => comparedText(line)),
    ),
  )
  const ingredients = readIngredients(ingredientBlocks, stepTexts)
  const sections = new Set(
    ingredients.rows.flatMap(row =>
      row.section ? [row.section.toLowerCase()] : [],
    ),
  )
  const steps = readSteps(stepBlocks, found.marked, sections)
  const labels = { ...steps.labels, ...ingredients.labels, ...head.labels }

  return {
    title: head.title,
    description: head.description,
    notes: [...ingredients.notes, ...steps.notes],
    servings: labels.servings ?? found.servings,
    prepTime: labels.prep,
    cookTime: labels.cook,
    totalTime: labels.total,
    labels: labels.labels ? [labels.labels] : [],
    ingredients: ingredients.rows,
    steps: steps.steps,
    stillMissing: steps.stillMissing,
    warnings: [
      ...(found.otherUnits ? [{ code: 'other-units' } as const] : []),
      ...(head.guessed
        ? [{ code: 'guessed-title', title: head.title } as const]
        : []),
      ...steps.warnings,
      ...(steps.dropped ? [{ code: 'dropped-text' } as const] : []),
    ],
    long:
      ingredients.long ||
      steps.long ||
      (found.marked && found.head.some(line => line.long)),
  }
}

/** Reads parts into a recipe, checked, or the problem that keeps it from the review. */
function readingOf(
  parts: RecipeParts,
  facts: PasteFacts,
): RecipeReading | ProblemReading {
  const { recipe, warnings } = recipeOf(parts)
  const check = checkPastedRecipe(recipe, {
    ...facts,
    longLine: parts.long,
    warnings: [...facts.warnings, ...warnings],
  })
  if (check.problem) {
    return {
      kind: 'problem',
      problem: check.problem,
      usedFormat: facts.usedFormat,
    }
  }
  return {
    kind: 'recipe',
    recipe,
    warnings: check.warnings,
    missingAmounts: check.missingAmounts,
    usedFormat: facts.usedFormat,
  }
}

// A title as titles are compared: "Banana Bread!" is "banana bread"
const comparedTitle = (title: string) =>
  title
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

// A later recipe's rows, in its own sections or else in one named by its title
const sectioned = <T extends { section?: string | null }>(
  rows: T[],
  title: string,
) => rows.map(row => (row.section || !title ? row : { ...row, section: title }))

/**
 * Several recipes as one: the first's title, description, times and
 * servings, and the later ones' rows in their own sections, or in sections
 * named by their titles.
 */
function combined(parts: RecipeParts[]): RecipeParts {
  const [first, ...later] = parts
  return {
    ...first,
    notes: parts.flatMap(part => part.notes),
    ingredients: [
      ...first.ingredients,
      ...later.flatMap(part => sectioned(part.ingredients, part.title)),
    ],
    steps: [
      ...first.steps,
      ...later.flatMap(part => sectioned(part.steps, part.title)),
    ],
    stillMissing: parts.flatMap(part => part.stillMissing),
    // The title is the first's, so only its guess is worth a warning
    warnings: [
      ...first.warnings,
      ...later.flatMap(part =>
        part.warnings.filter(warning => warning.code !== 'guessed-title'),
      ),
    ],
    long: parts.some(part => part.long),
  }
}

/**
 * The latest of each recipe given more than once under the same title, as
 * versions of it, in the place it was first given and warning of them.
 * Untitled recipes are each their own.
 */
function latestOfEach(parts: RecipeParts[], titles: string[]) {
  const latest = new Map<string | number, RecipeParts>()
  const counts = new Map<string | number, number>()
  for (const [index, part] of parts.entries()) {
    const key = titles[index] || index
    latest.set(key, part)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...latest].map(([key, part]): RecipeParts => {
    const count = counts.get(key) ?? 1
    if (count === 1) return part
    const versions = { code: 'several-versions', count } as const
    return { ...part, warnings: [...part.warnings, versions] }
  })
}

/**
 * Several recipes without start lines: versions of one, when they have
 * the same title or none has one, of which the latest is read, or else a
 * choice of each and all of them as one (R9), the latest of each title.
 */
function severalOf(parts: RecipeParts[], facts: PasteFacts): PasteReading {
  const titles = parts.map(part => comparedTitle(part.title))
  const named = titles.filter(Boolean)
  const versions =
    named.length === 0 ||
    (named.length === titles.length && new Set(titles).size === 1)
  if (versions) {
    return readingOf(parts.at(-1)!, {
      ...facts,
      warnings: [
        ...facts.warnings,
        { code: 'several-versions', count: parts.length },
      ],
    })
  }

  const latest = latestOfEach(parts, titles)
  const choices: ChoiceReading['choices'] = latest.map((part, index) => ({
    label: part.title || untitledChoiceLabel(index + 1),
    reading: readingOf(part, facts),
  }))
  choices.push({
    label: combinedChoiceLabel(latest.length),
    reading: readingOf(combined(latest), facts),
  })
  return { kind: 'choose', choices }
}

/** Whether what was pasted has a link to a chat with an assistant. */
function hasChatLink(text: string) {
  const links = [...text.matchAll(LINKS)].map(match => match[0])
  const bare = findLink(text)
  return [...links, ...(bare ? [bare] : [])].some(link =>
    isAssistantChatLink(link),
  )
}

const filled = (lines: PastedLine[]) =>
  lines.filter(line => !isBlank(line) && !line.rule)

/**
 * Reads a recipe from what someone pasted from their AI assistant: our
 * format, Markdown or plain text with chat around it, or JSON. It's pure
 * and runs in the browser, with no AI. The recipe is never marked as
 * imported: it has no source link, site or picture, and isn't public
 * (§3).
 */
export function readPastedRecipe(text: string): PasteReading {
  if (text.length > PAGE_LIMITS.text) {
    return { kind: 'problem', problem: 'too-long', usedFormat: false }
  }
  const normalized = normalizeText(text)
  const chatLink = hasChatLink(normalized)
  const json = recipeFromJson(normalized)
  if (json) return readingOf(json, { ...FROM_DATA, chatLink })

  const { text: unflattened, flat } = unflatten(normalized)
  const { lines, removed } = removePrompt(rejoinLines(cleanLines(unflattened)))
  const found = findRecipes(lines)
  const left = filled(lines)
  const facts: PasteFacts = {
    usedFormat: found.usedFormat,
    chatLink,
    asking: left.at(-1)?.text.endsWith('?') ?? false,
    promptRemoved: removed,
    onlyChat: left.every(line => isChatLine(line) || isSignOff(line)),
    longLine: false,
    warnings: [
      ...(flat ? [{ code: 'flat' } as const] : []),
      ...(found.versions > 1
        ? [{ code: 'several-versions', count: found.versions } as const]
        : []),
    ],
  }

  const parts = found.recipes.map(recipe => partsOf(recipe))
  if (parts.length > 1) return severalOf(parts, facts)
  return readingOf(parts[0] ?? NO_PARTS, facts)
}

/**
 * Reads a recipe that came as data, such as from someone's AI assistant
 * through Feast Planner's recipe checker, into a recipe for the review,
 * as a paste's recipe is read: the same labels, links, numbers and
 * warnings. Or the problem that keeps it from the review.
 */
export function readRecipeParts(
  parts: RecipeParts,
): RecipeReading | ProblemReading {
  return readingOf(parts, FROM_DATA)
}
