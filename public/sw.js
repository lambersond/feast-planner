// Feast Planner's service worker, started for everyone who opens it. It
// shows the notifications Feast Planner sends, such as an invitation to a
// household, and opens the page one is about when it's tapped. It loads
// pages from the network, as they'd load without it, and keeps one page of
// its own, shown in place of one that can't load for want of a connection.
// It caches nothing else, and answers nothing but page loads, so the app's
// data, photos and API calls go as they would without it. Answering page
// loads is also what has Chrome offer to install Feast Planner by itself.

const ICON = '/icons/icon-192.png'
// Android shows this in the status bar, in one colour from its opacity
const BADGE = '/icons/badge-72.png'

// Shown for a push that isn't one of Feast Planner's notifications, as
// browsers stop delivering to a site that gets one and shows nothing
const FALLBACK = { title: 'Feast Planner', body: '', url: '/' }

// Where Feast Planner is told which browsers to notify
const DEVICES = '/api/push/devices'

// Shown for a page that can't load, as when the phone's offline
const OFFLINE_PAGE = '/offline.html'
// Named for its version, so a new version's starts empty, and the old one's
// deleted. Change it with offline.html.
const CACHE_PREFIX = 'feast-planner-offline-'
const CACHE = `${CACHE_PREFIX}v1`

/** A page of this site to open, or its home page for anywhere else. */
function pageOnThisSite(url) {
  const home = new URL('/', globalThis.location.origin)
  if (typeof url !== 'string') return home.href
  try {
    const page = new URL(url, home)
    return page.origin === home.origin ? page.href : home.href
  } catch {
    return home.href
  }
}

/** What a push says, as Feast Planner sends it. */
function readMessage(data) {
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

/**
 * Brings a window of this site to the page: one already there, or another
 * one sent there, or a new one when there's none. A window only sends
 * itself elsewhere when this worker controls it, so one it doesn't gets a
 * new window beside it. A tap lets the worker focus a window or open one,
 * but only once, so the window is sent to the page first, which needs no
 * tap, and then focused, or a new one opened when it can't be sent.
 */
async function openPage(url) {
  const windows = await globalThis.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  })
  const there = windows.find(client => client.url === url)
  if (there) return there.focus()

  const [open] = windows
  const moved = await open?.navigate(url).catch(() => {})
  return moved ? moved.focus() : globalThis.clients.openWindow(url)
}

// Tells Feast Planner something about this browser's subscription. The
// request is from this site, with the person's session, as the page's are.
function tellFeastPlanner(method, body) {
  return fetch(DEVICES, {
    method,
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/**
 * Keeps notifications coming once the push service replaces or ends this
 * browser's subscription: subscribes again with the key the old one used,
 * unless the browser has already, and tells Feast Planner where to send
 * them now, and to forget where it sent them before.
 */
async function subscribeAgain({ oldSubscription, newSubscription }) {
  const key = oldSubscription?.options?.applicationServerKey
  const subscription =
    newSubscription ??
    (key &&
      (await globalThis.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      })))
  // Without the key it was made with, it can only be turned on again from
  // the Household page
  if (!subscription) return

  await tellFeastPlanner('POST', subscription.toJSON())
  const old = oldSubscription?.endpoint
  if (old && old !== subscription.endpoint) {
    await tellFeastPlanner('DELETE', { endpoint: old })
  }
}

// Keeps the offline page, fresh from the network rather than the
// browser's cache, so it's there when the network isn't
async function keepOfflinePage() {
  const cache = await globalThis.caches.open(CACHE)
  await cache.add(new Request(OFFLINE_PAGE, { cache: 'reload' }))
}

// Deletes what earlier versions kept, as only this one's page is shown
async function deleteOldCaches() {
  const names = await globalThis.caches.keys()
  await Promise.all(
    names
      .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE)
      .map(name => globalThis.caches.delete(name)),
  )
}

// Has the browser start loading a page while the worker starts, where it
// can, so answering page loads doesn't slow them
async function preloadPages() {
  await globalThis.registration.navigationPreload?.enable()
}

/**
 * A page load, from the network: the browser's own early start on it when
 * there is one, or a fetch of it. Only when the network fails, as offline,
 * the offline page, or the browser's own when it isn't kept, as when the
 * browser's cleared it, or it couldn't be fetched when the worker was
 * installed. A page that loads with an error is shown as it is.
 */
async function loadPage(event) {
  try {
    const preloaded = await event.preloadResponse
    return preloaded ?? (await fetch(event.request))
  } catch (error) {
    const offline = await globalThis.caches.match(OFFLINE_PAGE, {
      cacheName: CACHE,
    })
    if (offline) return offline
    throw error
  }
}

// A new version takes over straight away, as there's nothing of the old
// one's to keep
globalThis.addEventListener('install', event => {
  globalThis.skipWaiting()
  // Installed without the offline page when it can't be fetched, as when
  // the connection drops just then, rather than not at all, as notifications
  // and installing Feast Planner need the worker, and the browser shows its
  // own page in the offline page's place
  event.waitUntil(keepOfflinePage().catch(() => {}))
})
globalThis.addEventListener('activate', event => {
  event.waitUntil(
    Promise.all([
      globalThis.clients.claim(),
      deleteOldCaches(),
      preloadPages(),
    ]),
  )
})

// Only page loads, and not a form sent as one. Everything else isn't
// answered, so it goes to the network as without a worker.
globalThis.addEventListener('fetch', event => {
  const { request } = event
  if (request.mode !== 'navigate' || request.method !== 'GET') return
  event.respondWith(loadPage(event))
})

globalThis.addEventListener('push', event => {
  const { title, body, url } = readMessage(event.data)
  event.waitUntil(
    globalThis.registration.showNotification(title, {
      body,
      icon: ICON,
      badge: BADGE,
      // A second of the same kind, such as another invitation, replaces
      // the first, and still alerts
      tag: title,
      renotify: true,
      data: { url: pageOnThisSite(url) },
    }),
  )
})

globalThis.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(openPage(pageOnThisSite(event.notification.data?.url)))
})

globalThis.addEventListener('pushsubscriptionchange', event => {
  event.waitUntil(subscribeAgain(event))
})
