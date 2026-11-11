import 'server-only'
import { sendNotification, WebPushError } from 'web-push'
import { onPublicHost, publicAgent } from './public-agent'
import * as repository from './push-repository'
import { HOUSEHOLD_LIMITS as LIMITS, PRIVACY_CONTACT } from '@/constants'
import type {
  NewPushDevice,
  PersonalMessage,
  PushDeviceRow,
  PushFailure,
} from './types'
import type { PushMessage } from '@/schemas/types'

const UNAVAILABLE: PushFailure = {
  error: 'PUSH_UNAVAILABLE',
  message: 'Notifications aren’t available right now.',
}

const INVALID_DEVICE: PushFailure = {
  error: 'INVALID_DEVICE',
  message: 'This browser’s notification details couldn’t be read.',
}

// A notification about a household is old news after a day, so push
// services drop it rather than deliver it to a phone that was off longer
const TTL_SECONDS = 86_400

// How long a push service has to answer before it's given up on
const TIMEOUT_MS = 10_000

// What push services say once a browser has unsubscribed or gone
const GONE = new Set([404, 410])

/**
 * The keys Feast Planner signs notifications with, and who push services
 * can write to about them. Without both keys, notifications are off.
 */
function vapidDetails() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim()
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim()
  if (!publicKey || !privateKey) return

  const subject =
    process.env.VAPID_SUBJECT?.trim() || `mailto:${PRIVACY_CONTACT}`
  return { subject, publicKey, privateKey }
}

/** Whether notifications are set up, so devices can be saved and sent to. */
export function pushConfigured() {
  return vapidDetails() !== undefined
}

/**
 * Saves a browser someone turned notifications on in. Only their newest
 * few are kept. One whose endpoint is a private address isn't a push
 * service's, so it's refused.
 */
export async function saveDevice(
  userId: number,
  device: NewPushDevice,
): Promise<PushFailure | undefined> {
  if (!pushConfigured()) return UNAVAILABLE
  if (!onPublicHost(device.endpoint)) return INVALID_DEVICE
  await repository.saveDevice(userId, device, LIMITS.pushDevices)
}

/** Stops notifying one of someone's browsers. */
export function forgetDevice(userId: number, endpoint: string) {
  return repository.forgetDevice(userId, endpoint)
}

// Push services' errors say where they were sent, which is the browser's
// address for notifications, so only their status is logged
function reason(error: unknown) {
  if (error instanceof WebPushError) return `status ${error.statusCode}`
  return error instanceof Error ? error.message : String(error)
}

const isGone = (error: unknown) =>
  error instanceof WebPushError && GONE.has(error.statusCode)

const forget = (endpoint: string) =>
  repository
    .deleteDevice(endpoint)
    .catch(error =>
      console.error('Forgetting a device that’s gone failed:', reason(error)),
    )

/**
 * Sends a notification to one device, only ever to a push service on the
 * internet, never to Feast Planner's own network, for it to deliver within
 * `ttl` seconds or not at all. It never throws.
 */
async function sendTo(
  device: PushDeviceRow,
  payload: string,
  vapid: NonNullable<ReturnType<typeof vapidDetails>>,
  ttl = TTL_SECONDS,
) {
  const { endpoint, p256dh, auth } = device
  // Never a push service's, so it can't be sent to
  if (!onPublicHost(endpoint)) return forget(endpoint)
  try {
    await sendNotification({ endpoint, keys: { p256dh, auth } }, payload, {
      TTL: ttl,
      timeout: TIMEOUT_MS,
      vapidDetails: vapid,
      agent: publicAgent,
    })
  } catch (error) {
    if (isGone(error)) return forget(endpoint)
    console.error('Sending a notification failed:', reason(error))
  }
}

// The devices of these people, or none when they can't be found
const devicesOf = (userIds: number[]) =>
  repository.findDevices(userIds).catch(error => {
    console.error('Finding devices to notify failed:', reason(error))
    return []
  })

/**
 * Notifies every device of these people at once. A device its push service
 * no longer knows is forgotten. Nothing here throws: a notification that
 * can't be sent is only logged. Call it after the response, with after(),
 * so nobody waits on push services, and how long a response takes says
 * nothing about who was notified.
 */
export async function notify(userIds: number[], message: PushMessage) {
  const vapid = vapidDetails()
  if (!vapid || userIds.length === 0) return

  const devices = await devicesOf(userIds)
  const payload = JSON.stringify(message)
  await Promise.all(devices.map(device => sendTo(device, payload, vapid)))
}

/**
 * Sends each person their own notification, to every device of theirs at
 * once, finding everyone's devices together, each for as long as it's worth
 * delivering. Like notify, it never throws.
 */
export async function notifyEach(messages: PersonalMessage[]) {
  const vapid = vapidDetails()
  if (!vapid || messages.length === 0) return

  const sends = new Map(
    messages.map(({ userId, message, ttl }) => [
      userId,
      { payload: JSON.stringify(message), ttl },
    ]),
  )
  const devices = await devicesOf([...sends.keys()])
  await Promise.all(
    devices.map(device => {
      const send = sends.get(device.userId)
      return send && sendTo(device, send.payload, vapid, send.ttl)
    }),
  )
}
