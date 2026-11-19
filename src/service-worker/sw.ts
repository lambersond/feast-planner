// Feast Planner's service worker, started for everyone who opens it, and
// built into public/sw.js by `next build` (see next.config.mjs). It shows
// the notifications Feast Planner sends, and opens the page one is about
// when it's tapped. It keeps the app's code, so the app opens offline, and
// saves the pages, data and photos the person sees, and the recipes on
// their plan, to show offline: the network first, the saved copy when it
// fails. A page never saved shows the offline page. Answering page loads is
// also what has Chrome offer to install Feast Planner by itself.
import { Serwist } from 'serwist'
import { forgetSaved, runtimeCaching } from './caching'
import { keepSubscribed, openNotificationPage, showNotification } from './push'
import { syncShoppingList } from './sync-shopping-list'
import { codeLeftBehind } from './utils'
import {
  FORGET_SAVED,
  PREVIOUS_CODE_CACHE,
  SHOPPING_LIST_SYNC,
} from '@/constants/offline'
import type { PushSubscriptionChangeEvent, SyncEvent } from './types'

declare const self: ServiceWorkerGlobalScope

// Shown for a page that can't load, offline, when it wasn't saved
const OFFLINE_PAGE = '/offline.html'

// What the hand-written worker before this one kept: the offline page
const OLD_WORKERS_CACHES = 'feast-planner-offline-'

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // A new version takes over straight away, on every open page, so a fix
  // reaches everyone. A page still open from the last version, or saved
  // under it, finds the code of its own that this one doesn't keep, as
  // that's kept when this one's installed.
  skipWaiting: true,
  clientsClaim: true,
  // The browser starts loading a page while the worker starts, so
  // answering page loads doesn't slow them
  navigationPreload: true,
  runtimeCaching,
  fallbacks: {
    entries: [
      {
        url: OFFLINE_PAGE,
        matcher: ({ request }) => request.mode === 'navigate',
      },
    ],
  },
})

/**
 * Keeps the code the version being replaced kept and this one doesn't,
 * which a page saved under it, or still open from it, loads. Only the last
 * version's is kept. Once this one takes over, Serwist deletes it from what
 * it keeps of the app's code.
 */
async function keepCodeLeftBehind() {
  const precache = await caches.open(serwist.precacheStrategy.cacheName)
  const kept = await precache.keys()
  const keptNow = new Set(serwist.getUrlsToPrecacheKeys().values())
  const leftBehind = codeLeftBehind(
    kept.map(request => request.url),
    keptNow,
  )
  if (leftBehind.length === 0) return

  await caches.delete(PREVIOUS_CODE_CACHE)
  const previous = await caches.open(PREVIOUS_CODE_CACHE)
  for (const url of leftBehind) {
    const response = await precache.match(url)
    if (response) await previous.put(url, response)
  }
}

// Deletes the offline page the hand-written worker before this one kept
async function deleteOldWorkersCaches() {
  const names = await caches.keys()
  await Promise.all(
    names
      .filter(name => name.startsWith(OLD_WORKERS_CACHES))
      .map(name => caches.delete(name)),
  )
}

self.addEventListener('install', event => {
  // Keeping the last version's code is a nicety, so this one installs
  // without it rather than not at all
  event.waitUntil(keepCodeLeftBehind().catch(() => {}))
})
self.addEventListener('activate', event => {
  event.waitUntil(deleteOldWorkersCaches())
})

self.addEventListener('push', showNotification)
self.addEventListener('notificationclick', openNotificationPage)
self.addEventListener('pushsubscriptionchange', event => {
  keepSubscribed(event as PushSubscriptionChangeEvent)
})

// Where Background Sync says the connection's back, as on Android
self.addEventListener('sync', event => {
  const sync = event as SyncEvent
  if (sync.tag === SHOPPING_LIST_SYNC) sync.waitUntil(syncShoppingList())
})

// The app deletes the personal caches as someone signs out, or as someone
// else signs in, and asks the worker to forget what it noted of them
self.addEventListener('message', event => {
  if (event.data?.type === FORGET_SAVED) event.waitUntil(forgetSaved())
})

serwist.addEventListeners()
