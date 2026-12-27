import { SHOPPING_ITEM_LIMITS as LIMITS } from '@/constants'

// Where one thing ends and the next begins, as typed or dictated
const BETWEEN = /[,;\r\n]/

// Words said to start the next thing, wherever they're whole words, such as
// "milk next eggs" or "add milk add eggs". The longer ones go first, so "add
// item" is one. Not "and", which is inside too many things, as in "mac and
// cheese" or "salt and pepper".
const SPOKEN_BREAK =
  /(?<![\p{L}\p{N}])(?:(?:next|new|add)\s+item|next|add)(?![\p{L}\p{N}])/iu

// The spaces, commas and full stops either side of a spoken break, as a
// phone writes "Milk. Next. Eggs.": a run of them at the start of what's
// between two breaks, and each one at its end
const LEADING_MARKS = /^[\s,;.!?]+/
const BREAK_MARK = /[\s,;.!?]/

// "and" or "or" left over from a list said aloud, as in "eggs, and bread".
// Only straight after a comma: "Mac and cheese" is one thing.
const LEADING_JOIN = /^(?:(?:and|or)(?:\s+|$)|&\s*)/i

// The same said just before a spoken break, as in "add milk and add eggs",
// at the very end, which is taken off with the punctuation before it, as in
// "Add milk. And add eggs.", when it's a word of its own
const TRAILING_JOIN = /(?:and|or|&)$/i

// Dictation, and people, end a list with a full stop, and a phone can put
// one between things too, as in "milk, . eggs": a run of them at the start
// of a thing, and each one at its end
const LEADING_STOPS = /^[\s,.!?]+/
const STOP = /[\s.!?]/

// A cut can't leave half of a character that takes two, such as an emoji
const HALF_A_CHARACTER = /[\uD800-\uDBFF]$/

// Past a few, how many reads better than every name
const FEW = 3

// `text` without the characters `mark` matches at its end, found by walking
// back from it. A pattern for a run of them at the end would try again from
// each one of a run that isn't at the end, which takes seconds over a long
// one, as of full stops pasted in.
export function trimEndOf(text: string, mark: RegExp) {
  let end = text.length
  while (end > 0 && mark.test(text.charAt(end - 1))) end -= 1
  return text.slice(0, end)
}

// `text` without an "and" or "or" at its very end, and the punctuation
// before it, when it's a word of its own, so "Mac and cheese" and "Band"
// stay whole
function withoutTrailingJoin(text: string) {
  const join = TRAILING_JOIN.exec(text)
  if (!join) return text
  const before = text.slice(0, join.index)
  const rest = trimEndOf(before, BREAK_MARK)
  return before === '' || rest !== before ? rest : text
}

function tidy(part: string) {
  const name = trimEndOf(
    part
      .replaceAll(/\s+/g, ' ')
      .trim()
      .replace(LEADING_STOPS, '')
      .replace(LEADING_JOIN, ''),
    STOP,
  )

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
      const trimmed = trimEndOf(piece.replace(LEADING_MARKS, ''), BREAK_MARK)
      // Not after the last break, where it can be part way through a thing,
      // as "mac and" is while "cheese" is still to be said
      return index < last ? withoutTrailingJoin(trimmed) : trimmed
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
 * The things to add, to the shopping list or the pantry, in what someone
 * typed or said, such as "Milk, eggs, and bread." for milk, eggs and bread:
 * split at commas, semicolons, new lines and the words said between things,
 * such as "next", each once, and as many as one add takes, `max`: the
 * shopping list's unless it says.
 */
export const namesFromText = (text: string, max: number = LIMITS.perAdd) =>
  allNames(text).slice(0, max)

/** What's written past what one add takes, `max`, to add next. */
export const namesPastLimit = (text: string, max: number = LIMITS.perAdd) =>
  allNames(text).slice(max)

/**
 * What's said after an add that left some of what was written for the
 * next, as one add takes up to `max`.
 */
export const leftToAdd = (max: number) =>
  `You can add up to ${max} at once, so the rest are left to add.`

/**
 * What an add field has once an add is done, as more can be written while
 * it's sent: what's written since goes after `kept`, the part of what was
 * sent that stays. When what was sent was changed, all of it stays as it
 * is.
 */
export function afterSending(current: string, sent: string, kept: string) {
  if (current === sent) return kept
  if (!current.startsWith(sent)) return current
  const since = current.slice(sent.length).replace(/^[\s,;]+/, '')
  return [trimEndOf(kept, /[\s,;]/), since].filter(Boolean).join(', ')
}

/**
 * Things named in a sentence, such as "Milk, Eggs and Bread", or past a few
 * "4 things", so the shopping list and the pantry say what they added alike.
 */
export function thingsPhrase(names: string[]) {
  if (names.length > FEW) return `${names.length} things`
  if (names.length === 1) return names[0]
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}
