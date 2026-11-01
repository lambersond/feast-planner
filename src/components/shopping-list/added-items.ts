import { SHOPPING_ITEM_LIMITS as LIMITS } from '@/constants'
import type { Heard } from './types'

// Where one thing ends and the next begins, as typed or dictated
const BETWEEN = /[,;\r\n]/

// Words said to start the next thing, wherever they're whole words, such as
// "milk next eggs" or "add milk add eggs". The longer ones go first, so "add
// item" is one. Not "and", which is inside too many things, as in "mac and
// cheese" or "salt and pepper".
const SPOKEN_BREAK =
  /(?<![\p{L}\p{N}])(?:(?:next|new|add)\s+item|next|add)(?![\p{L}\p{N}])/iu

// The spaces, commas and full stops either side of a spoken break, as a
// phone writes "Milk. Next. Eggs."
const AROUND_A_BREAK = /^[\s,;.!?]+|[\s,;.!?]+$/g

// "and" or "or" left over from a list said aloud, as in "eggs, and bread".
// Only straight after a comma: "Mac and cheese" is one thing.
const LEADING_JOIN = /^(?:(?:and|or)(?:\s+|$)|&\s*)/i

// The same said just before a spoken break, as in "add milk and add eggs",
// with the punctuation before it, as in "Add milk. And add eggs." Only as a
// word of its own at the very end, so "Mac and cheese" and "Band" stay whole.
const TRAILING_JOIN = /(?:^|[\s,;.!?]+)(?:and|or|&)$/i

// Dictation, and people, end a list with a full stop, and a phone can put
// one between things too, as in "milk, . eggs"
const LEADING_STOPS = /^[\s,.!?]+/
const TRAILING_STOPS = /[\s.!?]+$/

// A cut can't leave half of a character that takes two, such as an emoji
const HALF_A_CHARACTER = /[\uD800-\uDBFF]$/

function tidy(part: string) {
  const name = part
    .replaceAll(/\s+/g, ' ')
    .trim()
    .replace(LEADING_STOPS, '')
    .replace(LEADING_JOIN, '')
    .replace(TRAILING_STOPS, '')

  return name.slice(0, LIMITS.length).replace(HALF_A_CHARACTER, '').trimEnd()
}

/**
 * `text` with each word said to start the next thing written as a comma, such
 * as "milk, eggs" for "milk next eggs", so it splits there. A break with
 * nothing one side of it goes, with the punctuation around it, so there's no
 * comma at the start or end, or two together, and so does an "and" or "or"
 * said just before one. Text without one is as it was.
 */
export function withSpokenBreaks(text: string) {
  const pieces = text.split(SPOKEN_BREAK)
  if (pieces.length === 1) return text
  const last = pieces.length - 1
  return pieces
    .map((piece, index) => {
      const trimmed = piece.replaceAll(AROUND_A_BREAK, '')
      // Not after the last break, where it can be part way through a thing,
      // as "mac and" is while "cheese" is still to be said
      return index < last ? trimmed.replace(TRAILING_JOIN, '') : trimmed
    })
    .filter(Boolean)
    .join(', ')
}

// Each thing written, tidied, once
function allNames(text: string) {
  const seen = new Set<string>()
  const names: string[] = []
  for (const part of withSpokenBreaks(text).split(BETWEEN)) {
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
 * semicolons, new lines and the words said between things, such as "next",
 * each once, and as many as one add takes.
 */
export const namesFromText = (text: string) =>
  allNames(text).slice(0, LIMITS.perAdd)

/** What's written past what one add takes, to add next. */
export const namesPastLimit = (text: string) =>
  allNames(text).slice(LIMITS.perAdd)

/**
 * Dictation goes after what's already written, each part after a comma, with
 * the words said between things, such as "next", written as commas too, and
 * without the full stop Safari can end a part with. Until there's a thing
 * heard, such as when only "next" was said, what's written is as it was, so
 * the comma typed at its end stays to keep what's typed after apart.
 */
export function withHeard(written: string, { final, interim }: Heard) {
  const heard = [...final, interim]
    .map(part => withSpokenBreaks(part).replace(/[.!?]+$/, ''))
    .filter(Boolean)
  if (heard.length === 0) return written
  return [written.replace(/[\s,;]+$/, ''), ...heard].filter(Boolean).join(', ')
}

/**
 * What the field has once an add is done, as more can be written while it's
 * sent: what's written since goes after `kept`, the part of what was sent
 * that stays. When what was sent was changed, all of it stays as it is.
 */
export function afterSending(current: string, sent: string, kept: string) {
  if (current === sent) return kept
  if (!current.startsWith(sent)) return current
  const since = current.slice(sent.length).replace(/^[\s,;]+/, '')
  return [kept.replace(/[\s,;]+$/, ''), since].filter(Boolean).join(', ')
}
