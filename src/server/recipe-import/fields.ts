import { cleanText, toList } from './text'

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
