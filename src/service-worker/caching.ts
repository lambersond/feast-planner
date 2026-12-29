import {
  CacheableResponsePlugin,
  CacheExpiration,
  CacheFirst,
  ExpirationPlugin,
  NetworkFirst,
  NetworkOnly,
  type RuntimeCaching,
  type SerwistPlugin,
} from 'serwist'
import {
  dataCacheKey,
  isAppCode,
  isData,
  isPage,
  isPhoto,
  pageCacheKey,
} from './utils'
import {
  PERSONAL_CACHES,
  PREVIOUS_CODE_CACHE,
  SAVED_COPY_HEADER,
} from '@/constants/offline'
import { toDateKey } from '@/utils/meal-schedule'

// How long a page or its data waits for the network before the copy saved
// is shown, so a weak signal falls back quickly
const NETWORK_TIMEOUT_SECONDS = 3

// The most pages, and answers of the API, kept: the app's pages and the
// recipes seen lately, and their data. The least lately used go first.
const MAX_SAVED = 50

// Photos are kept for a month, the 60 seen last, and all go when the
// device runs short of space
const PHOTO_LIMITS = {
  maxEntries: 60,
  maxAgeSeconds: 30 * 24 * 60 * 60,
  purgeOnQuotaError: true,
}

// Only what loaded is kept, never an error or a redirect
const onlyLoaded = new CacheableResponsePlugin({ statuses: [200] })

// Data is kept without the days that move on with the day it's asked on
const withoutMovingDays: SerwistPlugin = {
  cacheKeyWillBeUsed: async ({ request }) =>
    dataCacheKey(request.url, toDateKey(new Date())),
}

// A meal's page is kept once for each meal and plan, whichever dish it's
// opened on, and the pantry once, from wherever it's opened
const onePerPage: SerwistPlugin = {
  cacheKeyWillBeUsed: async ({ request }) => pageCacheKey(request.url),
}

// What the network gives isn't kept
const keepNothing: SerwistPlugin = { cacheWillUpdate: async () => {} }

// What's answered with from what was saved says so, for the app to know
// it's offline, and, by its Date header, how old what it shows is
const markedSaved: SerwistPlugin = {
  cachedResponseWillBeUsed: async ({ cachedResponse }) => {
    if (!cachedResponse) return cachedResponse
    const headers = new Headers(cachedResponse.headers)
    headers.set(SAVED_COPY_HEADER, '1')
    return new Response(cachedResponse.body, {
      status: cachedResponse.status,
      statusText: cachedResponse.statusText,
      headers,
    })
  },
}

// Network first, saving what loads, for the saved copy offline, waiting
// `networkTimeoutSeconds` for the network, or as long as it takes without.
// Its Date header says when it was saved.
const networkFirst = (
  cacheName: string,
  plugins: SerwistPlugin[],
  networkTimeoutSeconds?: number,
) =>
  new NetworkFirst({
    cacheName,
    networkTimeoutSeconds,
    matchOptions: { ignoreVary: true },
    plugins: [
      onlyLoaded,
      ...plugins,
      new ExpirationPlugin({ maxEntries: MAX_SAVED }),
    ],
  })

// Who's signed in waits for the network however slow it is, and is the
// copy saved only once the network fails, as offline: a copy of before, as
// of being signed out, isn't shown in place of who's signed in now
const SESSION_PATH = '/api/auth/session'

/**
 * How the worker answers what isn't the app's own code, which it keeps as
 * it's installed. Only this site's GET requests are answered; the rest go
 * to the network as without the worker.
 */
export const runtimeCaching: RuntimeCaching[] = [
  {
    matcher: ({ url, sameOrigin }) =>
      sameOrigin && url.pathname === SESSION_PATH,
    handler: networkFirst(PERSONAL_CACHES.data, [markedSaved]),
  },
  {
    matcher: ({ url, sameOrigin }) => sameOrigin && isData(url),
    handler: networkFirst(
      PERSONAL_CACHES.data,
      [withoutMovingDays, markedSaved],
      NETWORK_TIMEOUT_SECONDS,
    ),
  },
  // A page answered with from what was saved says so too, as the app also
  // asks for pages, to save them, and isn't to take that for reaching it
  {
    matcher: ({ request, url, sameOrigin }) =>
      sameOrigin && isPage(request, url),
    handler: networkFirst(
      PERSONAL_CACHES.pages,
      [onePerPage, markedSaved],
      NETWORK_TIMEOUT_SECONDS,
    ),
  },
  {
    matcher: ({ url, sameOrigin }) => sameOrigin && isPhoto(url),
    handler: new CacheFirst({
      cacheName: PERSONAL_CACHES.photos,
      plugins: [onlyLoaded, new ExpirationPlugin(PHOTO_LIMITS)],
    }),
  },
  // Code the version kept doesn't have, as for a page saved under the last
  // one, or still open from it: from what the last one kept
  {
    matcher: ({ url, sameOrigin }) => sameOrigin && isAppCode(url),
    handler: new CacheFirst({
      cacheName: PREVIOUS_CODE_CACHE,
      plugins: [keepNothing],
    }),
  },
  // Any other page load, such as the API's address Google's sign-in comes
  // back to: with what the browser started loading as the worker started.
  // Left unanswered, the browser loads it again, and the second load of the
  // sign-in uses Google's one-time code again, which fails.
  {
    matcher: ({ request, sameOrigin }) =>
      sameOrigin && request.mode === 'navigate',
    handler: new NetworkOnly(),
  },
]

/**
 * Forgets what the worker noted of the personal caches to expire them,
 * which names the pages and photos, once the app's deleted them. It's the
 * app that deletes them, before anything else is saved: deleting them here
 * too, later, would delete what's been saved since, as of whoever signed in.
 */
export function forgetSaved() {
  return Promise.all(
    Object.values(PERSONAL_CACHES).map(name =>
      new CacheExpiration(name, { maxEntries: MAX_SAVED }).delete(),
    ),
  )
}
