import { pageOnThisSite, readMessage } from './utils'
import type { NotificationShown, PushSubscriptionChangeEvent } from './types'

declare const self: ServiceWorkerGlobalScope

const ICON = '/icons/icon-192.png'
// Android shows this in the status bar, in one colour from its opacity
const BADGE = '/icons/badge-72.png'

// Where Feast Planner is told which browsers to notify
const DEVICES = '/api/push/devices'

/** Shows a notification Feast Planner sends, opening its page when tapped. */
export function showNotification(event: PushEvent) {
  const { title, body, url } = readMessage(event.data)
  const options: NotificationShown = {
    body,
    icon: ICON,
    badge: BADGE,
    // A second of the same kind, such as another invitation, replaces the
    // first, and still alerts
    tag: title,
    renotify: true,
    data: { url: pageOnThisSite(url, self.location.origin) },
  }
  event.waitUntil(self.registration.showNotification(title, options))
}

/**
 * Brings a window of this site to the page: one already there, or another
 * one sent there, or a new one when there's none. A window only sends
 * itself elsewhere when this worker controls it, so one it doesn't gets a
 * new window beside it. A tap lets the worker focus a window or open one,
 * but only once, so the window is sent to the page first, which needs no
 * tap, and then focused, or a new one opened when it can't be sent.
 */
async function openPage(url: string) {
  const windows = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  })
  const there = windows.find(client => client.url === url)
  if (there) return there.focus()

  const [open] = windows
  const moved = await open?.navigate(url).catch(() => {})
  return moved ? moved.focus() : self.clients.openWindow(url)
}

/** Opens the page a tapped notification is about. */
export function openNotificationPage(event: NotificationEvent) {
  event.notification.close()
  const url = pageOnThisSite(event.notification.data?.url, self.location.origin)
  event.waitUntil(openPage(url))
}

// Tells Feast Planner something about this browser's subscription. The
// request is from this site, with the person's session, as the page's are.
function tellFeastPlanner(method: 'POST' | 'DELETE', body: unknown) {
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
async function subscribeAgain({
  oldSubscription,
  newSubscription,
}: PushSubscriptionChangeEvent) {
  const key = oldSubscription?.options?.applicationServerKey
  const subscription =
    newSubscription ??
    (key &&
      (await self.registration.pushManager.subscribe({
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

/** Keeps notifications coming once the push service changes the subscription. */
export function keepSubscribed(event: PushSubscriptionChangeEvent) {
  event.waitUntil(subscribeAgain(event))
}
