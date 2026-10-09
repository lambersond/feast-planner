import { load } from 'cheerio'

// pinterest.com, pinterest.ca, pinterest.co.uk, pinterest.com.au, ...
const PINTEREST_HOST = /(?:^|\.)pinterest\.[a-z]{2,3}(?:\.[a-z]{2})?$/i

export function isPinterestUrl(url: URL) {
  return url.hostname === 'pin.it' || PINTEREST_HOST.test(url.hostname)
}

function externalUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
    return isPinterestUrl(url) ? undefined : url.href
  } catch {
    return undefined
  }
}

/** Depth-first search for the pin's outbound `link` in Pinterest's page data. */
function findLink(value: unknown, depth = 0): string | undefined {
  if (depth > 12 || typeof value !== 'object' || value === null)
    return undefined

  if (Array.isArray(value)) {
    for (const item of value) {
      const link = findLink(item, depth + 1)
      if (link) return link
    }
    return undefined
  }

  const node = value as Record<string, unknown>
  const link = externalUrl(node.link)
  if (link) return link

  for (const child of Object.values(node)) {
    const found = findLink(child, depth + 1)
    if (found) return found
  }
  return undefined
}

/**
 * Finds the original page a Pinterest pin links to. Pin pages carry the
 * outbound link in their embedded JSON data, and sometimes in meta tags.
 */
export function findPinSourceUrl(html: string): string | undefined {
  const $ = load(html)

  for (const script of $('script')) {
    const element = $(script)
    const type = element.attr('type') ?? ''
    if (!type.includes('json')) continue
    try {
      const link = findLink(JSON.parse(element.text()))
      if (link) return link
    } catch {
      // not JSON; keep looking
    }
  }

  const meta = $('meta[property="og:see_also"], meta[name="og:see_also"]')
    .first()
    .attr('content')
  if (externalUrl(meta)) return externalUrl(meta)

  // Last resort: a `"link":"https:\/\/..."` pair in inline script data.
  for (const match of html.matchAll(/"link"\s*:\s*"(https?:[^"]+)"/g)) {
    try {
      // Decodes JSON escapes such as \/ and \u002F
      const link = externalUrl(JSON.parse(`"${match[1]}"`))
      if (link) return link
    } catch {
      // not a valid JSON string; keep looking
    }
  }

  return undefined
}
