// Feast Planner's service worker. It shows the notifications Feast Planner
// sends, such as an invitation to a household, and opens the page one is
// about when it's tapped. It caches nothing, so pages load as they would
// without it.

const ICON = '/icons/icon-192.png'
// Android shows this in the status bar, in one colour from its opacity
const BADGE = '/icons/badge-72.png'

// Shown for a push that isn't one of Feast Planner's notifications, as
// browsers stop delivering to a site that gets one and shows nothing
const FALLBACK = { title: 'Feast Planner', body: '', url: '/' }

// Where Feast Planner is told which browsers to notify
const DEVICES = '/api/push/devices'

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

// A new version takes over straight away, as there's nothing to keep
globalThis.addEventListener('install', () => globalThis.skipWaiting())
globalThis.addEventListener('activate', event => {
  event.waitUntil(globalThis.clients.claim())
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
