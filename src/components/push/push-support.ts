import type { PushSupport } from './types'

type AppleNavigator = Navigator & { standalone?: boolean }

/**
 * The key Feast Planner's notifications are sent with. Notifications are
 * set up only when the app's built with it.
 */
export const vapidPublicKey = () =>
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim()

/**
 * Whether this is an iPhone or iPad. iPads say they're Macs, but Macs have
 * no touch screen.
 */
export function onIphoneOrIpad() {
  const { userAgent, maxTouchPoints = 0 } = navigator
  return (
    /iPhone|iPad|iPod/.test(userAgent) ||
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
  )
}

/**
 * Whether Feast Planner was opened as an installed app, as from an
 * iPhone's Home Screen, which is the only place an iPhone lets a site
 * notify.
 */
export function openedAsApp() {
  return (
    globalThis.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as AppleNavigator).standalone === true
  )
}

const canNotify = () =>
  'serviceWorker' in navigator &&
  'PushManager' in globalThis &&
  'Notification' in globalThis

/**
 * Whether notifications can be turned on here: not in a browser without
 * them, not on an iPhone or iPad until Feast Planner's opened from the Home
 * Screen, and not once the person's blocked them. Only call it in the
 * browser, after the page has mounted.
 */
export function pushSupport(): PushSupport {
  if (onIphoneOrIpad() && !openedAsApp()) return 'add-to-home-screen'
  if (!canNotify()) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  return 'available'
}
