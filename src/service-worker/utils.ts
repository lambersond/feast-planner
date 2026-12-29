import { addDays } from '@/utils/meal-schedule'
import type { PushedMessage } from './types'

// Shown for a push that isn't one of Feast Planner's notifications, as
// browsers stop delivering to a site that gets one and shows nothing
const FALLBACK: PushedMessage = { title: 'Feast Planner', body: '' }

/** A page of this site to open, or its home page for anywhere else. */
export function pageOnThisSite(url: unknown, origin: string): string {
  const home = new URL('/', origin)
  if (typeof url !== 'string') return home.href
  try {
    const page = new URL(url, home)
    return page.origin === home.origin ? page.href : home.href
  } catch {
    return home.href
  }
}

/** What a push says, as Feast Planner sends it. */
export function readMessage(
  data: PushMessageData | null | undefined,
): PushedMessage {
  try {
    const message = data?.json()
    if (typeof message?.title === 'string' && message.title) {
      const body = typeof message.body === 'string' ? message.body : ''
      return { title: message.title, body, url: message.url }
    }
  } catch {
    // Not JSON, so not Feast Planner's
  }
  return FALLBACK
}

// The data the pages kept for offline use show: the person's recipes, their
// plan, with what was had and cooked, the shopping list, the pantry it
// leaves things off for, the household, and who's signed in. Nothing else
// of the API is kept, such as imports, shares or notifications.
const DATA_PATHS = new Set([
  '/api/user',
  '/api/meal-plan',
  '/api/meal-plan/history',
  '/api/meal-plan/cooked',
  '/api/shopping-list',
  '/api/pantry',
  '/api/household',
  '/api/auth/session',
])

/** Whether a request on this site is for data the app keeps offline. */
export const isData = (url: URL) => DATA_PATHS.has(url.pathname)

/**
 * Whether a request on this site is for one of its pages: a page load, or
 * the app saving a page for later, which asks for its HTML. Next's own
 * requests for a page's data, for links between pages, aren't: offline they
 * fail, and Next loads the page instead, which is.
 */
export function isPage(request: Request, url: URL) {
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_next/')) {
    return false
  }
  if (request.headers.has('rsc') || url.searchParams.has('_rsc')) return false
  return (
    request.mode === 'navigate' ||
    (request.headers.get('accept') ?? '').includes('text/html')
  )
}

/** Whether a request on this site is for a photo, as Next resizes them. */
export const isPhoto = (url: URL) => url.pathname === '/_next/image'

/** Whether a request on this site is for the app's code or its files. */
export const isAppCode = (url: URL) => url.pathname.startsWith('/_next/static/')

/**
 * The address data is kept under. The app asks for the plan, what was had,
 * the shopping list and the pantry as of the day it's asked on, which moves
 * on, so those are kept without the day: offline on a later day still finds the
 * last copy of the same plan's. So are this week's days before today, up
 * to yesterday, by the week's first day. The plan's other days, and the
 * meals cooked before the latest, are kept by their days, as they're those
 * days' alone. `today` is the device's day, as the app's.
 */
export function dataCacheKey(address: string, today: string) {
  const url = new URL(address)
  const query = url.searchParams
  const forgetDays = (...names: string[]) => {
    for (const name of names) query.delete(name)
  }

  switch (url.pathname) {
    case '/api/meal-plan': {
      if (!query.has('to')) forgetDays('from')
      else if (query.get('to') === addDays(today, -1)) forgetDays('to')
      break
    }
    case '/api/meal-plan/history':
    case '/api/pantry': {
      forgetDays('today')
      break
    }
    case '/api/meal-plan/cooked': {
      if (query.get('until') === today) forgetDays('since', 'until')
      break
    }
    case '/api/shopping-list': {
      forgetDays('from')
      break
    }
  }
  query.sort()
  return url.href
}

// What a meal's page's address says that doesn't change the page saved:
// the dish it opens on, which the page reads from the address, and where it
// goes back to
const MEAL_PAGE_CHOICES = ['dish', 'from']

// What the pantry's address says that doesn't change the page saved: where
// it goes back to, which the page reads from the address
const PANTRY_CHOICES = ['from']

// What the address of the page at `path` says that doesn't change the page
// saved
function choicesOf(path: string) {
  if (path.startsWith('/meals/')) return MEAL_PAGE_CHOICES
  return path === '/pantry' ? PANTRY_CHOICES : []
}

/**
 * The address a page is kept under: its own, but for a meal's page, which
 * is kept once for each meal and plan, whichever dish it's opened on and
 * from wherever, so a link to any of its dishes finds it offline, and for
 * the pantry, which is kept once, from wherever it's opened.
 */
export function pageCacheKey(address: string) {
  const url = new URL(address)
  const choices = choicesOf(url.pathname)
  if (choices.length === 0) return address
  for (const name of choices) url.searchParams.delete(name)
  return url.href
}

/**
 * The app's code, of what was kept before, that a new version doesn't keep
 * itself: the last version's, which pages saved under it still use.
 */
export const codeLeftBehind = (kept: string[], keptNow: Set<string>) =>
  kept.filter(url => isAppCode(new URL(url)) && !keptNow.has(url))
