/** Feast Planner's service worker, which shows its notifications. */
const SERVICE_WORKER = '/sw.js'

const DEVICES = '/api/push/devices'

const TURN_ON_FAILED = 'Notifications couldn’t be turned on. Try again.'
const TURN_OFF_FAILED = 'Notifications couldn’t be turned off. Try again.'

// What went wrong, in the API's words when it says
async function failure(response: Response | void, fallback: string) {
  const body = await response?.json().catch(() => {})
  return new Error(typeof body?.message === 'string' ? body.message : fallback)
}

// Runs one of the browser's steps, which fail with messages meant for
// developers, failing with one for people instead
async function browserStep<T>(step: () => Promise<T>, message: string) {
  try {
    return await step()
  } catch {
    throw new Error(message)
  }
}

/** The bytes of a VAPID public key, which is written in URL-safe base64. */
export function keyBytes(publicKey: string) {
  const base64 = publicKey.replaceAll('-', '+').replaceAll('_', '/')
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
  return Uint8Array.from(atob(padded), letter => letter.codePointAt(0) ?? 0)
}

/**
 * Whether a subscription was made with this public key, so notifications
 * signed with it reach it. One that doesn't say is taken to be.
 */
export function madeWithKey(subscription: PushSubscription, publicKey: string) {
  const used = subscription.options?.applicationServerKey
  if (!used) return true
  const made = new Uint8Array(used)
  const expected = keyBytes(publicKey)
  return (
    made.length === expected.length &&
    made.every((byte, index) => byte === expected[index])
  )
}

/** This browser's subscription to Feast Planner's notifications, if any. */
export async function findSubscription(): Promise<
  PushSubscription | undefined
> {
  if (!('serviceWorker' in navigator)) return
  const registration = await navigator.serviceWorker.getRegistration('/')
  return (await registration?.pushManager?.getSubscription()) ?? undefined
}

/** Tells Feast Planner to send the person's notifications to this browser. */
export async function saveDevice(subscription: PushSubscription) {
  const response = await fetch(DEVICES, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(subscription.toJSON()),
  }).catch(() => {})

  if (!response?.ok) throw await failure(response, TURN_ON_FAILED)
}

// Tells Feast Planner to stop notifying this browser. It's sent even as the
// page goes, as signing out moves on to another page.
async function forgetDevice(endpoint: string) {
  const response = await fetch(DEVICES, {
    method: 'DELETE',
    credentials: 'include',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ endpoint }),
  }).catch(() => {})

  if (!response?.ok) throw await failure(response, TURN_OFF_FAILED)
}

/**
 * Turns notifications on for this browser: starts the service worker that
 * shows them, subscribes to them with Feast Planner's public key, and tells
 * Feast Planner. Ask the person's permission first. When Feast Planner
 * can't be told, the browser unsubscribes again, so it's on or off for
 * both, and the error says why.
 */
export async function turnOnThisDevice(
  publicKey: string,
): Promise<PushSubscription> {
  const subscription = await browserStep(async () => {
    await navigator.serviceWorker.register(SERVICE_WORKER, {
      scope: '/',
      updateViaCache: 'none',
    })
    const { pushManager } = await navigator.serviceWorker.ready
    // One made before with another key can't be sent to, so it's replaced,
    // and Feast Planner forgets it, as sending to it would only fail
    const old = await pushManager.getSubscription()
    if (old) {
      await old.unsubscribe()
      await forgetDevice(old.endpoint).catch(() => {})
    }
    return pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(publicKey),
    })
  }, TURN_ON_FAILED)

  try {
    await saveDevice(subscription)
  } catch (error) {
    await subscription.unsubscribe().catch(() => {})
    throw error
  }
  return subscription
}

/**
 * Turns notifications off for this browser. Once it's unsubscribed nothing
 * reaches it, so Feast Planner not hearing of it isn't an error: the push
 * service tells it the browser's gone the next time it sends.
 */
export async function turnOffThisDevice(): Promise<void> {
  const subscription = await browserStep(findSubscription, TURN_OFF_FAILED)
  if (!subscription) return

  const unsubscribed = await browserStep(
    () => subscription.unsubscribe(),
    TURN_OFF_FAILED,
  )
  if (!unsubscribed) throw new Error(TURN_OFF_FAILED)
  await forgetDevice(subscription.endpoint).catch(() => {})
}

/**
 * Stops notifications to this browser, as the person signs out, so the next
 * person to use it doesn't get theirs. It never throws: signing out goes on
 * whatever happens here.
 */
export async function forgetThisDevice(): Promise<void> {
  try {
    const subscription = await findSubscription()
    if (!subscription) return
    await Promise.allSettled([
      subscription.unsubscribe(),
      forgetDevice(subscription.endpoint),
    ])
  } catch {
    // The browser couldn't say, so there's nothing more to do
  }
}
