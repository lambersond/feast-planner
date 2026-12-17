import { straightQuotes } from './clean-lines'
import { LABEL_WORDS, PROMPT_LAST } from './constants'
import { leadless, listTitleOf } from './line-kinds'
import type { PastedLine } from './types'

// Text this short, or on more lines, didn't lose its line breaks
const FLAT_MAX_LINES = 3
const FLAT_MIN_LENGTH = 200
// Inline bullets that split a flattened list when there are this many
const FLAT_MIN_BULLETS = 3

// The breaks a flattened paste lost, put back before what each starts
const FLAT_BREAKS = [
  // Our start line
  /\s(?=feast\s*planner\s+recipe\s+v\d)/gi,
  // A list's title: "Ingredients:", "Steps:"
  /\s(?=(?:Ingredients|Steps|Instructions|Method|Directions)\s?:)/g,
  // A heading's "#", or bold that starts a label or a list's title
  new RegExp(
    String.raw`\s(?=#{1,6}\s|\*\*(?:${LABEL_WORDS}|ingredients|steps|instructions|method|directions)\b)`,
    'gi',
  ),
  // A heading for a part: "For the sauce:", "To serve:"
  /\s(?=(?:For|To)(?: [^\s:]+){1,4}:(?:\s|$))/g,
  // Bullets that are never anything else: •, ▪, ◦
  /\s(?=[•▪◦]\s)/g,
  // A step's number before a capital: " 2. Add"
  /\s(?=\d{1,2}[.)]\s+[A-Z])/g,
  // Our end line
  /\s(?=End of (?:the )?recipe\b)/g,
]
// After our start line
const AFTER_START = /(feast\s*planner\s+recipe\s+v\d+)\s/gi
// A label, in the head of a flattened recipe: " Servings: 4"
const FLAT_LABEL = new RegExp(String.raw`\s(?=(?:${LABEL_WORDS}):\s)`, 'gi')
// Where a flattened recipe's lists start, after which labels aren't split off
const FIRST_LIST =
  /\b(?:Ingredients|Steps|Instructions|Method|Directions)\s?:|#{1,6}\s/
// Dashes and stars as bullets: " - 2 eggs", " * 2 eggs"
const INLINE_BULLET = /\s(?=[*-]\s)/g

// Split points of a line a renderer joined (R7)
const START_AT = /^(feast\s*planner\s+recipe\s+v\d+)\b[\s:.,-]*(\S.*)$/i
// Our start line after other text: "…into Feast Planner. Feast Planner recipe v1"
const START_INSIDE = /\s(?=feast\s*planner\s+recipe\s+v\d+\b)/i
const LABEL_START = new RegExp(String.raw`^(?:${LABEL_WORDS})\s*:\s`, 'i')
const LATER_LABEL = new RegExp(
  String.raw`\s?[,|·•]?\s(?=(?:${LABEL_WORDS}):\s)`,
  'gi',
)
const TITLE_AND_TEXT = /^([^:]{1,60}):\s*(\S.*)$/
// "salt, to taste For serving:" and "Ladle into bowls. End of recipe"
const TRAILING_PART = /\s((?:For|To)(?: [^\s:]+){1,4}:)$/
const TRAILING_END = /\s(End of (?:the )?recipe\.?)$/
// "Let's start. End of Feast Planner instructions", the prompt's last line
// joined to the one above, so the whole prompt can still be found
const TRAILING_PROMPT_LAST = new RegExp(String.raw`\s(${PROMPT_LAST}\.?)$`, 'i')
// "…comes out clean. Still missing:", the list of what's missing after a step
const TRAILING_MISSING = /\s(still missing\s?:)$/i
// "1 tbsp olive oil Steps:", a list's title after the line above it
const TRAILING_LIST =
  /\s((?:Ingredients|Steps|Instructions|Method|Directions)\s?:)$/

/**
 * Text with its line breaks, spaces and fraction slashes as the reader
 * expects them: CRLF, CR, U+2028, U+2029 and <br> as line breaks, no-break
 * spaces as spaces, no zero-width characters or soft hyphens, and "⁄" and
 * "∕" as "/", so "1⁄2 cup" reads as an amount (R2).
 */
export function normalizeText(text: string) {
  return text
    .replaceAll(/\r\n?|[\u2028\u2029]/g, '\n')
    .replaceAll(/<br\s*\/?>/gi, '\n')
    .replaceAll(/[\u00A0\u2007\u202F]/g, ' ')
    .replaceAll(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
    .replaceAll(/[\u2044\u2215]/g, '/')
}

// Labels split off a flattened recipe's head, before its first list
function splitFlatLabels(text: string) {
  const end = FIRST_LIST.exec(text)?.index ?? text.length
  return text.slice(0, end).replaceAll(FLAT_LABEL, '\n') + text.slice(end)
}

/**
 * Puts back the line breaks of a paste that lost them, as a copy from some
 * apps does: before our start line, labels, lists' titles, headings,
 * bullets, step numbers and our end line (R4). Text on more than 3 lines,
 * or shorter than 200 characters, is left as it is.
 */
export function unflatten(text: string): { text: string; flat: boolean } {
  const lines = text.split('\n').filter(line => line.trim())
  if (lines.length > FLAT_MAX_LINES || text.length < FLAT_MIN_LENGTH) {
    return { text, flat: false }
  }

  let broken = text
  for (const pattern of FLAT_BREAKS) broken = broken.replaceAll(pattern, '\n')
  broken = splitFlatLabels(broken.replaceAll(AFTER_START, '$1\n'))
  if ((text.match(INLINE_BULLET) ?? []).length >= FLAT_MIN_BULLETS) {
    broken = broken.replaceAll(INLINE_BULLET, '\n')
  }
  return { text: broken, flat: true }
}

// A list's own title and the text after its colon: "Ingredients: For the
// soup:". "Preparation: 10 minutes" is a label.
function splitListTitle(text: string) {
  const match = TITLE_AND_TEXT.exec(text)
  if (!match) return
  const title = listTitleOf(pieceOf(match[1]))
  if (!title || title.part || /^\d/.test(match[2])) return
  return [`${match[1]}:`, match[2]]
}

// The points a line a renderer joined splits at, in order
function splitText(text: string): string[] {
  const inside = START_INSIDE.exec(text)
  if (inside) {
    return [
      ...splitText(text.slice(0, inside.index)),
      ...splitText(text.slice(inside.index + 1)),
    ]
  }
  const start = START_AT.exec(text)
  if (start) return [start[1], ...splitText(start[2])]

  const title = splitListTitle(leadless(text))
  if (title) return [title[0], ...splitText(title[1])]

  const trailing =
    TRAILING_PART.exec(text) ??
    TRAILING_END.exec(text) ??
    TRAILING_PROMPT_LAST.exec(text) ??
    TRAILING_MISSING.exec(text) ??
    TRAILING_LIST.exec(text)
  if (trailing) {
    return [...splitText(text.slice(0, trailing.index)), trailing[1]]
  }

  if (LABEL_START.test(text)) {
    return text
      .split(LATER_LABEL)
      .map(piece => piece.trim())
      .filter(Boolean)
  }
  return [text]
}

// A line made of a piece of another
function pieceOf(text: string, from?: PastedLine): PastedLine {
  return {
    text,
    match: straightQuotes(text),
    indent: 0,
    bold: from?.bold ?? false,
    boldSpans: from?.boldSpans.filter(span => text.includes(span)) ?? [],
    rule: false,
    long: false,
  }
}

/**
 * Splits lines a renderer joined, as Markdown's soft line breaks do: before
 * and after our start line, before each label after a first one, after a
 * list's title, and before a part's heading, a list's title, "Still
 * missing:", our end line or the prompt's last line at the end of a line
 * (R7). Long lines and rules are left as they are.
 */
export function rejoinLines(lines: PastedLine[]): PastedLine[] {
  return lines.flatMap(line => {
    if (line.long || line.rule || !line.text) return [line]
    const pieces = splitText(line.text)
    if (pieces.length === 1) return [line]
    return pieces.map((piece, index) => ({
      ...pieceOf(piece, line),
      indent: index === 0 ? line.indent : 0,
    }))
  })
}
