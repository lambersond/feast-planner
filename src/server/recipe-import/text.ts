import { load } from 'cheerio'

const ENTITY_OR_TAG = /<[a-z/!]|&(?:#\d+|#x[\da-f]+|[a-z]+);/i

/**
 * Turns a value from page markup into plain text: decodes HTML entities,
 * strips tags and collapses whitespace. Structured data is often encoded twice
 * (`&amp;#8217;`), so decoding runs a second pass when needed.
 */
export function cleanText(value: unknown): string {
  if (typeof value === 'number') return String(value)
  if (typeof value !== 'string') return ''

  let text = value
  for (let pass = 0; pass < 2 && ENTITY_OR_TAG.test(text); pass++) {
    text = load(text, undefined, false).root().text()
  }

  return text.replaceAll(/\s+/g, ' ').trim()
}

/**
 * Splits an instruction block into separate steps on line breaks, paragraphs
 * and list items, dropping leading numbering such as `1.` or `Step 2:`.
 */
export function splitLines(value: string): string[] {
  const withBreaks = value
    .replaceAll(/<br\s*\/?>/gi, '\n')
    .replaceAll(/<\/(?:p|li|div|h\d)>/gi, '\n')

  return withBreaks
    .split(/\n+/)
    .map(line => cleanText(line).replace(/^(?:step\s*)?\d+[.):]\s+/i, ''))
    .filter(Boolean)
}

export function truncate(value: string, max: number) {
  if (value.length <= max) return value
  const cut = value.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut}…`
}

export function toList(value: unknown): unknown[] {
  if (value === undefined || value === null) return []
  return Array.isArray(value) ? value : [value]
}

export function absoluteHttpUrl(value: unknown, base: URL): string {
  if (typeof value !== 'string' || !value.trim()) return ''
  try {
    const url = new URL(value.trim(), base)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : ''
  } catch {
    return ''
  }
}
