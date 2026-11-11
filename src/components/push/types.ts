import type { RefObject } from 'react'

/** Whether this browser can show Feast Planner's notifications, and if not, why. */
export type PushSupport =
  'unsupported' | 'add-to-home-screen' | 'blocked' | 'available'

export type PushState =
  Exclude<PushSupport, 'available'> | 'checking' | 'off' | 'on'

// What's said in each state, but while it's being worked out, and on an
// iPhone or iPad not yet on the Home Screen, which gets steps instead
export type Said = Exclude<PushState, 'checking' | 'add-to-home-screen'>

/**
 * Notifications on this device: whether they're on, or what's stopping
 * them, and turning them on or off, with where focus goes once that's done.
 */
export type PushSettingsState = {
  state: PushState
  busy: boolean
  error?: string
  button: RefObject<HTMLButtonElement | null>
  text: RefObject<HTMLParagraphElement | null>
  turnOn: () => Promise<void>
  turnOff: () => Promise<void>
}

export type PushControlsProps = { push: PushSettingsState }
