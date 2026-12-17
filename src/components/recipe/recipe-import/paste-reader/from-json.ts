import { ingredientsFromLines } from './pasted-ingredients'
import { RECIPE_LIMITS } from '@/constants'
import { sectionName, stepLineOf, stepsFromText } from '@/utils/recipe-lines'
import type { RecipeParts } from './types'
import type { IngredientRow, StepRow } from '@/utils/types'

type JsonObject = Record<string, unknown>

// A code fence's opening line and its language: ```json, ~~~, ```
const FENCE_OPEN = /^\s*(`{3,}|~{3,})\s*([\w+-]*)\s*$/
const CURLY_DOUBLE = /[“”„]/g
const CURLY_SINGLE = /[‘’]/g

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** A key's value, whatever case the key is in, from the first key it has. */
function valueOf(object: JsonObject, ...keys: string[]): unknown {
  const wanted = keys.map(key => key.toLowerCase())
  for (const key of wanted) {
    const found = Object.keys(object).find(own => own.toLowerCase() === key)
    if (found !== undefined) return object[found]
  }
}

const textOf = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number'
    ? String(value).trim()
    : ''

const listOf = (value: unknown): unknown[] => {
  if (Array.isArray(value)) return value
  return value === undefined || value === null ? [] : [value]
}

// The content of each fence that's JSON or has no language
function fencedJson(lines: string[]) {
  const found: string[] = []
  for (let index = 0; index < lines.length; index++) {
    const open = FENCE_OPEN.exec(lines[index])
    if (!open) continue
    const close = lines.findIndex(
      (line, at) => at > index && line.trim().startsWith(open[1]),
    )
    const end = close === -1 ? lines.length : close
    if (!open[2] || open[2].toLowerCase() === 'json') {
      found.push(lines.slice(index + 1, end).join('\n'))
    }
    index = end
  }
  return found
}

/**
 * Where JSON can be in what was pasted, in the order it's looked for: in a
 * fence, the whole text, or from the first line starting with "{" to the
 * last ending with "}".
 */
function candidatesOf(text: string) {
  const lines = text.split('\n')
  const candidates = fencedJson(lines)
  const trimmed = text.trim()
  if (/^[[{]/.test(trimmed)) candidates.push(trimmed)
  const first = lines.findIndex(line => line.trimStart().startsWith('{'))
  const last = lines.findLastIndex(line => line.trimEnd().endsWith('}'))
  if (first !== -1 && last >= first) {
    candidates.push(lines.slice(first, last + 1).join('\n'))
  }
  return candidates
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    try {
      return JSON.parse(
        text.replaceAll(CURLY_DOUBLE, '"').replaceAll(CURLY_SINGLE, "'"),
      )
    } catch {
      return undefined
    }
  }
}

// Whether an object can be a recipe: no type, or schema.org's Recipe, with
// a title or ingredients
function isRecipe(value: unknown): value is JsonObject {
  if (!isObject(value)) return false
  const type = value['@type']
  const typed =
    type === undefined ||
    type === 'Recipe' ||
    (Array.isArray(type) && type.includes('Recipe'))
  return (
    typed &&
    valueOf(value, 'title', 'name', 'ingredients', 'recipeIngredient') !==
      undefined
  )
}

/** The recipe in parsed JSON: the object, or the first in @graph or an array. */
function recipeObjectOf(value: unknown): JsonObject | undefined {
  if (isRecipe(value)) return value
  const items = isObject(value) ? listOf(value['@graph']) : listOf(value)
  return items.find(item => isRecipe(item)) as JsonObject | undefined
}

type Grouped = { texts: string[]; section?: string; rows: IngredientRow[] }

// An ingredient given in parts: its amount, unit, name and notes
function rowOf(item: JsonObject, section?: string): IngredientRow {
  const quantity = [
    textOf(valueOf(item, 'quantity', 'amount')),
    textOf(valueOf(item, 'unit', 'units')),
  ]
    .filter(Boolean)
    .join(' ')
  const name = [
    textOf(valueOf(item, 'name', 'item', 'ingredient')),
    textOf(valueOf(item, 'notes', 'preparation')),
  ]
    .filter(Boolean)
    .join(', ')
  const own = textOf(valueOf(item, 'section', 'group'))
  return { quantity, name, section: own ? sectionName(own) : section }
}

// An ingredient's group in one list, in the order they come
function groupIngredients(items: unknown[], section?: string): Grouped[] {
  const groups: Grouped[] = [{ texts: [], section, rows: [] }]
  for (const item of items) {
    const group = groups.at(-1)!
    if (typeof item === 'string') {
      group.texts.push(item)
      continue
    }
    if (!isObject(item)) continue
    const nested = valueOf(item, 'items', 'ingredients')
    if (Array.isArray(nested)) {
      const name = textOf(valueOf(item, 'section', 'name', 'group'))
      groups.push(
        ...groupIngredients(nested, name ? sectionName(name) : section),
        { texts: [], section, rows: [] },
      )
    } else {
      groups.push(
        { texts: [], section, rows: [rowOf(item, section)] },
        { texts: [], section, rows: [] },
      )
    }
  }
  return groups
}

/** A recipe's ingredients, each item a line of text, an object or a group (R3). */
function ingredientsOf(value: unknown): IngredientRow[] {
  const items = typeof value === 'string' ? value.split('\n') : listOf(value)
  return groupIngredients(items).flatMap(group => [
    ...ingredientsFromLines(group.texts, group.section),
    ...group.rows,
  ])
}

const stepTextOf = (item: unknown) =>
  typeof item === 'string' ? item : textOf(isObject(item) ? item.text : '')

/** A recipe's steps: text, {text}, HowToStep, HowToSection or a group (R3). */
function stepsOf(value: unknown, section?: string): StepRow[] {
  if (typeof value === 'string') return stepsFromText(value, section)
  return listOf(value).flatMap(item => {
    const nested = isObject(item)
      ? valueOf(item, 'itemListElement', 'steps', 'items')
      : undefined
    if (isObject(item) && Array.isArray(nested)) {
      const name = textOf(valueOf(item, 'name', 'section'))
      return stepsOf(nested, name ? sectionName(name) : section)
    }
    const text = stepLineOf(stepTextOf(item))
    return text ? [{ text, section }] : []
  })
}

// Labels given as a list or as text with commas
const wordsOf = (value: unknown) =>
  listOf(value).flatMap(item => textOf(item).split(/[,;]/))

const firstOf = (value: unknown) =>
  Array.isArray(value) ? textOf(value[0]) : textOf(value)

// A time as given: minutes as a number, or text, as "PT20M" or "20 minutes"
const timeOf = (value: unknown) =>
  typeof value === 'number' ? value : textOf(value)

const isLongLine = (line: string) => line.length > RECIPE_LIMITS.step

/**
 * Whether any text in a value, however deep, has a line longer than a step
 * can be. Looked at without recursion, as JSON can nest deeply.
 */
function hasLongLine(value: unknown) {
  const left = [value]
  while (left.length > 0) {
    const next = left.pop()
    if (typeof next === 'string') {
      if (next.split('\n').some(line => isLongLine(line))) return true
    } else if (Array.isArray(next) || isObject(next)) {
      for (const item of Object.values(next)) left.push(item)
    }
  }
  return false
}

/**
 * A recipe's parts from its JSON object, ours or schema.org's. Ingredients
 * or steps with a line too long to read aren't read, and the recipe can't
 * be reviewed (R5).
 */
function partsOf(object: JsonObject): RecipeParts {
  const ingredients = valueOf(object, 'ingredients', 'recipeIngredient')
  const steps = valueOf(
    object,
    'steps',
    'instructions',
    'method',
    'recipeInstructions',
  )
  const long = hasLongLine(ingredients) || hasLongLine(steps)
  return {
    title: textOf(valueOf(object, 'title', 'name')),
    description: textOf(valueOf(object, 'description')),
    notes: [],
    servings: firstOf(
      valueOf(object, 'servings', 'serves', 'yield', 'recipeYield'),
    ),
    prepTime: timeOf(valueOf(object, 'prepTime')),
    cookTime: timeOf(valueOf(object, 'cookTime')),
    totalTime: timeOf(valueOf(object, 'totalTime')),
    labels: wordsOf(
      valueOf(object, 'labels', 'tags', 'keywords', 'recipeCategory'),
    ),
    ingredients: long ? [] : ingredientsOf(ingredients),
    steps: long ? [] : stepsOf(steps),
    stillMissing: wordsOf(valueOf(object, 'stillMissing', 'missing'))
      .map(item => item.trim())
      .filter(Boolean),
    warnings: [],
    long,
  }
}

/**
 * The recipe in JSON that was pasted, ours or schema.org's, in a fence or
 * not, or undefined when there's none, and the text is read as text (R3).
 * Its link, picture, author and nutrition are never read.
 */
export function recipeFromJson(text: string): RecipeParts | undefined {
  for (const candidate of candidatesOf(text)) {
    const value = parsed(candidate)
    if (value === undefined) continue
    const object = recipeObjectOf(value)
    return object ? partsOf(object) : undefined
  }
}
