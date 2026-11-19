import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist'

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    /** The app's code and files to keep, which the worker's build writes in. */
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined
  }
}

/**
 * How a notification is shown, with `renotify`, which browsers take and
 * TypeScript's own types don't have.
 */
export type NotificationShown = NotificationOptions & { renotify?: boolean }

/** A notification, as Feast Planner's pushes say what to show. */
export type PushedMessage = { title: string; body: string; url?: unknown }

/**
 * The event a browser fires when the push service replaces or ends a
 * subscription, which TypeScript's own types don't have.
 */
export interface PushSubscriptionChangeEvent extends ExtendableEvent {
  readonly oldSubscription: PushSubscription | null
  readonly newSubscription: PushSubscription | null
}

/** Background Sync's event, which TypeScript's own types don't have. */
export interface SyncEvent extends ExtendableEvent {
  readonly tag: string
}
