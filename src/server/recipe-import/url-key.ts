// Query parameters that only track where a click came from. Short, common
// names such as `ref`, `id`, `s` or `cid` stay: some sites pick a page by them
const TRACKING = new Set([
  'dclid',
  'epik',
  'fb_action_ids',
  'fb_action_types',
  'fb_ref',
  'fb_source',
  'fbclid',
  'gbraid',
  'gclid',
  'igshid',
  'li_fat_id',
  'mc_cid',
  'mc_eid',
  'mkt_tok',
  'msclkid',
  'oly_anon_id',
  'oly_enc_id',
  'rb_clickid',
  'ref_src',
  'ref_url',
  's_cid',
  'sc_cid',
  'ttclid',
  'twclid',
  'vero_id',
  'wbraid',
  'yclid',
  '_branch_match_id',
  '_ga',
  '_gl',
  '_hsenc',
  '_hsmi',
])

// Query parameters that ask for a page's AMP version, which is the same page
const isAmpQuery = (name: string, value: string) =>
  (name === 'amp' && (value === '' || value === '1')) ||
  (name === 'outputType' && value === 'amp')

const isTracking = (name: string) =>
  name.startsWith('utm_') || TRACKING.has(name)

// `www.`, and the mobile and AMP versions of a site, which have its pages,
// unless that's all there is to its name, as amp.dev is
const SAME_SITE_PREFIX = /^(?:(?:www|m|amp)\.)+(?=[^.]+\.)/

const AMP_PATH = '/amp'

function withoutTrailingSlashes(path: string) {
  let end = path.length
  while (end > 0 && path[end - 1] === '/') end--
  return path.slice(0, end)
}

// A page's path, without trailing slashes or the `/amp` of its AMP version
function pagePath(pathname: string) {
  const path = withoutTrailingSlashes(pathname)
  const page = path.endsWith(AMP_PATH)
    ? withoutTrailingSlashes(path.slice(0, -AMP_PATH.length))
    : path
  return page || '/'
}

/**
 * The same page's links written one way, so an import can be found again
 * from another link to it: https, no `www.`, `m.` or `amp.`, no fragment, no
 * trailing slash or `/amp`, no tracking parameters or ones asking for its
 * AMP version, and the rest of the query sorted. Undefined for links that
 * aren't web pages.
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
    .filter(([name, value]) => !isTracking(name) && !isAmpQuery(name, value))
    .toSorted(([a], [b]) => a.localeCompare(b))
  const search = new URLSearchParams(query).toString()
  const host = url.hostname.replace(SAME_SITE_PREFIX, '')
  const port = url.port ? `:${url.port}` : ''
  const path = pagePath(url.pathname)

  return `https://${host}${port}${path}${search ? `?${search}` : ''}`
}
