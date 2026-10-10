// Query parameters that only track where a click came from
const TRACKING = new Set([
  'dclid',
  'fbclid',
  'gbraid',
  'gclid',
  'igshid',
  'mc_cid',
  'mc_eid',
  'mkt_tok',
  'msclkid',
  'wbraid',
  'yclid',
  '_hsenc',
  '_hsmi',
])

/**
 * The same page's links written one way, so an import can be found again
 * from another link to it: https, no `www.`, no fragment, no trailing slash,
 * no tracking parameters, and the rest of the query sorted. Undefined for
 * links that aren't web pages.
 */
export function urlKey(link: string | URL) {
  let url: URL
  try {
    url = new URL(link)
  } catch {
    return
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return

  const query = [...url.searchParams]
    .filter(([name]) => !name.startsWith('utm_') && !TRACKING.has(name))
    .toSorted(([a], [b]) => a.localeCompare(b))
  const search = new URLSearchParams(query).toString()
  const host = url.hostname.replace(/^www\./, '')
  const port = url.port ? `:${url.port}` : ''
  const path = url.pathname.replace(/\/+$/, '') || '/'

  return `https://${host}${port}${path}${search ? `?${search}` : ''}`
}
