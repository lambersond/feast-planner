import { cleanText, toList } from './text'
import type { ExtractedIngredient, ExtractedStep } from './types'

const MAX_TAGS = 20
const MAX_TAG_LENGTH = 40

/** Reads the first number from a schema.org `recipeYield`, e.g. `4 servings`. */
export function parseServings(value: unknown): number | undefined {
  for (const item of toList(value)) {
    const match =
      typeof item === 'number' ? String(item) : /\d+/.exec(cleanText(item))?.[0]
    const servings = Math.round(Number(match))
    if (servings > 0) return Math.min(servings, 1000)
  }
  return undefined
}

/**
 * Reads calories from a schema.org `calories`, such as `350 kcal`, `1,200
 * calories` or `1465 kJ`, which it turns into calories.
 */
export function parseCalories(value: unknown): number | undefined {
  for (const item of toList(value)) {
    const text = typeof item === 'number' ? String(item) : cleanText(item)
    const match =
      /(\d{1,3}(?:,\d{3})+|\d+)(?:[.,]\d+)?\s*(kj|kilojoules?)?/i.exec(text)
    if (!match) continue
    const amount = Number(match[1].replaceAll(',', ''))
    const calories = Math.round(match[2] ? amount / 4.184 : amount)
    if (calories > 0) return calories
  }
  return undefined
}

/**
 * Builds lowercase, de-duplicated tags from categories, cuisines and
 * keywords. Keyword fields are often a single comma-separated string.
 */
export function normalizeTags(...values: unknown[]): string[] {
  const tags = new Set<string>()

  for (const value of values.flatMap(item => toList(item))) {
    for (const part of cleanText(value).split(/[,;|]/)) {
      const tag = part.replace(/^#/, '').trim().toLowerCase()
      if (tag && tag.length <= MAX_TAG_LENGTH) tags.add(tag)
    }
  }

  return [...tags].slice(0, MAX_TAGS)
}

/**
 * Recognizes group headings that some sites put in the ingredient list, like
 * `For the sauce:`, `FOR THE MARINADE` or `To serve`.
 */
function isIngredientHeading(line: string) {
  if (/\d/.test(line) || line.length > 60) return false
  return (
    line.endsWith(':') ||
    /^(?:for|to)\s+(?:the\s+)?[a-z][\w\s&,'-]*$/i.test(line) ||
    (/[A-Z]{3}/.test(line) && line === line.toUpperCase())
  )
}

/** Turns heading lines in an ingredient list into sections for what follows. */
export function groupIngredients(lines: string[]): ExtractedIngredient[] {
  const ingredients: ExtractedIngredient[] = []
  let section: string | undefined

  for (const line of lines) {
    if (isIngredientHeading(line)) {
      section = line.replace(/:$/, '').trim()
      continue
    }
    ingredients.push(section ? { text: line, section } : { text: line })
  }

  return ingredients
}

/**
 * Splits "1. Do this. 2. Do that." on its own numbering when the numbers
 * count up. The leading "1." may already have been removed, so the sequence
 * can also start at 2.
 */
function splitNumbered(text: string): string[] {
  const markers = [...text.matchAll(/(?<!\d)(\d{1,2})\.\s*(?=[A-Z])/g)]
  const start = Number(markers[0]?.[1])
  const counts = markers.map(match => Number(match[1]))
  if (
    markers.length < 2 ||
    (start !== 1 && start !== 2) ||
    counts.some((count, i) => count !== start + i)
  ) {
    return []
  }

  const parts = [text.slice(0, markers[0].index)]
  for (const [i, match] of markers.entries()) {
    parts.push(text.slice(match.index + match[0].length, markers[i + 1]?.index))
  }
  return parts.map(part => part.trim()).filter(Boolean)
}

/** Splits sentences glued together when paragraphs lost their spacing. */
function splitGlued(text: string): string[] {
  return text
    .split(/(?<=[\da-z)][.!?])(?=[A-Z][a-z])/)
    .map(part => part.trim())
    .filter(Boolean)
}

/**
 * Some sites put a whole method into one step. When that happens, split it
 * back up on its own numbering, or on paragraph boundaries if it's long.
 */
export function resplitSteps(steps: ExtractedStep[]): ExtractedStep[] {
  if (steps.length !== 1) return steps

  const [{ text, section }] = steps
  const numbered = splitNumbered(text)
  const parts =
    numbered.length > 1 || text.length < 300 ? numbered : splitGlued(text)

  return parts.length > 1 ? parts.map(part => ({ text: part, section })) : steps
}
