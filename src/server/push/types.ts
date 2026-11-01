/** A browser to notify, as its push service knows it. */
export type PushDeviceRow = {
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
