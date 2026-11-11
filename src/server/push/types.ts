import type { PushMessage } from '@/schemas/types'

/** A browser to notify, as its push service knows it, and whose it is. */
export type PushDeviceRow = {
  userId: number
  endpoint: string
  p256dh: string
  auth: string
}

/** A browser's subscription, as it sends it to be saved. */
export type NewPushDevice = {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

export type PushFailure = {
  error: 'PUSH_UNAVAILABLE' | 'INVALID_DEVICE'
  message: string
}

/**
 * A notification for one person, and how many seconds it's worth
 * delivering for (`ttl`), when it's not a day.
 */
export type PersonalMessage = {
  userId: number
  message: PushMessage
  ttl?: number
}
