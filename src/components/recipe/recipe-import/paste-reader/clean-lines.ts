import { RECIPE_LIMITS } from '@/constants'
import type { PastedLine } from './types'

// A code fence's own line: ``` or ~~~, with its language, as in ```json
const FENCE = /^\s*(?:`{3,}|~{3,})[\w+-]*\s*$/
// A Markdown rule: ---, ***, ___, or with spaces, as in - - -
const RULE = /^(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/
// A quote's ">" before a line
const QUOTE = /^(?:>\s?)+/
// What comes before a line's text: a heading's "#", a bullet or a number
const PREFIX = /^(?:#{1,6}\s+|(?:[-*+•]|\d{1,3}[.)])\s+)?/
// Italics in * or _, at word boundaries, but not a bullet's "* "
const STAR_ITALICS = /(^|[^\w*\\])\*(?=[^\s*])([^*]*[^\s*\\])?\*(?![\w*])/g
const UNDERSCORE_ITALICS = /(^|[^\w\\])_(?=[^\s_])([^_]*[^\s_\\])?_(?!\w)/g
const CODE = /`([^`]+)`/g
// A Markdown link or image: [text](url) reads as its text
const LINK = /!?\[([^\]]*)\]\([^)]*\)/g
// A character Markdown escapes: \*, \_, \#, \.
const ESCAPED = /\\([\\`*_{}[\]()#+\-.!|>~<])/g
// Keycap emoji, as in "1️⃣ Preheat", which are step numbers
const KEYCAP = /(\d)\uFE0F?\u20E3/g
const KEYCAP_TEN = '\u{1F51F}'
// Emoji, and the joiners and skin tones that go with them
const EMOJI = /\p{Extended_Pictographic}|\p{Emoji_Modifier}|\uFE0F|\u200D/gu
// A space left before the end of a line, as "Bread 🍌:" leaves
const SPACE_BEFORE_END = / +([:!?.,])$/

const TAB_WIDTH = 4

/** A blank line. */
export const blankLine = (): PastedLine => ({
  text: '',
  match: '',
  indent: 0,
  bold: false,
  boldSpans: [],
  rule: false,
  long: false,
})

/** Text with curly quotes made straight, to compare with. */
export const straightQuotes = (text: string) =>
  text.replaceAll(/[‘’]/g, "'").replaceAll(/[“”]/g, '"')

function indentOf(raw: string) {
  let indent = 0
  for (const char of raw) {
    if (char === ' ') indent += 1
    else if (char === '\t') indent += TAB_WIDTH
    else break
  }
  return indent
}

const isWordChar = (char = '') => /\w/.test(char)

// Whether a pair of `mark` can be bold around `inner`: not around spaces,
// and for __, not inside a word, as snake__case is
function boldPair(text: string, open: number, close: number, mark: string) {
  const inner = text.slice(open + mark.length, close)
  if (!inner.trim() || inner !== inner.trim() || text[open - 1] === '\\') {
    return false
  }
  return (
    mark === '**' ||
    (!isWordChar(text[open - 1]) && !isWordChar(text[close + mark.length]))
  )
}

/**
 * Takes Markdown's bold out of text, pairing each "**" or "__" with the
 * next. It runs once along the text, however many marks it has.
 */
function stripBold(text: string) {
  const spans: string[] = []
  let result = text
  for (const mark of ['**', '__']) {
    let out = ''
    let from = 0
    let open = result.indexOf(mark)
    while (open !== -1) {
      const close = result.indexOf(mark, open + mark.length)
      if (close === -1) break
      if (boldPair(result, open, close, mark)) {
        const inner = result.slice(open + mark.length, close)
        out += result.slice(from, open) + inner
        spans.push(inner)
        from = close + mark.length
        open = result.indexOf(mark, from)
      } else {
        open = close
      }
    }
    result = out + result.slice(from)
  }
  return { text: result, spans }
}

// Whether the text after a line's bullet or number is all bold
function isWholeBold(rest: string) {
  const match = /^(\*\*|__)(.*)(\*\*|__):?$/.exec(rest)
  return (
    match !== null &&
    match[1] === match[3] &&
    match[2].trim() !== '' &&
    !match[2].includes(match[1])
  )
}

const withoutEmoji = (text: string) =>
  text
    .replaceAll(KEYCAP, '$1.')
    .replaceAll(KEYCAP_TEN, '10.')
    .replaceAll(EMOJI, ' ')

// Spaces made one, though tabs stay, as they split a table's cells
const tidy = (text: string) =>
  text.replaceAll(/ {2,}/g, ' ').trim().replace(SPACE_BEFORE_END, '$1')

const withoutInline = (text: string) =>
  text
    .replaceAll(STAR_ITALICS, '$1$2')
    .replaceAll(UNDERSCORE_ITALICS, '$1$2')
    .replaceAll(CODE, '$1')
    .replaceAll(LINK, '$1')
    .replaceAll(ESCAPED, '$1')

/** A line too long to be read: kept as pasted, to be left out or refused. */
function longLine(raw: string): PastedLine {
  const text = raw.trim()
  return { ...blankLine(), text, match: text, long: true }
}

/** A line without Markdown or emoji, its indent, bold and bold spans kept (R6). */
export function cleanLine(raw: string): PastedLine {
  const indent = indentOf(raw)
  const trimmed = raw.trim()
  if (RULE.test(trimmed)) {
    return { ...blankLine(), text: trimmed, match: trimmed, indent, rule: true }
  }

  const quoted = trimmed.replace(QUOTE, '')
  const prefix = PREFIX.exec(quoted)?.[0] ?? ''
  const rest = quoted.slice(prefix.length)
  const bold = isWholeBold(withoutEmoji(rest).trim())
  const unbolded = stripBold(rest)
  const text = tidy(withoutEmoji(withoutInline(prefix + unbolded.text)))
  return {
    text,
    match: straightQuotes(text),
    indent,
    bold,
    boldSpans: unbolded.spans
      .map(span => tidy(withoutEmoji(withoutInline(span))))
      .filter(Boolean),
    rule: false,
    long: false,
  }
}

/**
 * The lines of pasted text, each cleaned of Markdown and emoji, without
 * code fences' own lines. A line longer than a step can be is left as it
 * was, marked long, before any pattern runs on it (R5, R6).
 */
export function cleanLines(text: string): PastedLine[] {
  return text
    .split('\n')
    .filter(raw => raw.length > RECIPE_LIMITS.step || !FENCE.test(raw))
    .map(raw =>
      raw.length > RECIPE_LIMITS.step ? longLine(raw) : cleanLine(raw),
    )
}
