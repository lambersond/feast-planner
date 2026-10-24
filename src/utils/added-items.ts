import { SHOPPING_ITEM_LIMITS as LIMITS } from '@/constants'

// Where one thing ends and the next begins, as typed or dictated
const BETWEEN = /[,;\r\n]/

// "and" or "or" left over from a list said aloud, as in "eggs, and bread".
// Only straight after a comma: "Mac and cheese" is one thing.
const LEADING_JOIN = /^(?:(?:and|or)(?:\s+|$)|&\s*)/i

// Dictation, and people, end a list with a full stop
const TRAILING_STOPS = /[\s.!?]+$/

// A cut can't leave half of a character that takes two, such as an emoji
const HALF_A_CHARACTER = /[\uD800-\uDBFF]$/

function tidy(part: string) {
  const name = part
    .replaceAll(/\s+/g, ' ')
    .trim()
    .replace(LEADING_JOIN, '')
    .replace(TRAILING_STOPS, '')

  return name.slice(0, LIMITS.length).replace(HALF_A_CHARACTER, '').trimEnd()
}

// Each thing written, tidied, once
function allNames(text: string) {
  const seen = new Set<string>()
  const names: string[] = []
  for (const part of text.split(BETWEEN)) {
    const name = tidy(part)
    const key = name.toLocaleLowerCase('en')
    if (!name || seen.has(key)) continue
    seen.add(key)
    names.push(name)
  }
  return names
}

/**
 * The things to add to the shopping list in what someone typed or said, such
 * as "Milk, eggs, and bread." for milk, eggs and bread: split at commas,
 * semicolons and new lines, each once, and as many as one add takes.
 */
export const namesFromText = (text: string) =>
  allNames(text).slice(0, LIMITS.perAdd)

/** What's written past what one add takes, to add next. */
export const namesPastLimit = (text: string) =>
  allNames(text).slice(LIMITS.perAdd)
