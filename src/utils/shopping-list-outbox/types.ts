import type { PlanScopeName } from '@/schemas/household-schema'

/**
 * A change to a shopping list, as the API takes it: to the plan `scope`'s
 * list, in the shop from the day `from` on.
 */
export type ShoppingListChange = { scope: PlanScopeName; from: string } & (
  | { kind: 'check'; itemId: number; checked: boolean }
  | { kind: 'add'; names: string[] }
  | { kind: 'remove'; itemId: number }
)

/**
 * A change kept on the device, to send once there's a connection: whose it
 * is, as it's only ever sent under their session, and when it was made.
 */
export type KeptChange = ShoppingListChange & { userId: number; at: number }

/** A change waiting in the outbox, by its place in it. */
export type OutboxChange = KeptChange & { id: number }

/** Where the outbox is kept, in the order changes were made. */
export type OutboxStore = {
  add: (change: KeptChange) => Promise<void>
  /** The changes waiting, the oldest first. */
  all: () => Promise<OutboxChange[]>
  remove: (id: number) => Promise<void>
  clear: () => Promise<void>
}

/**
 * What became of a change sent: saved; dropped, as it can't be applied to
 * the list as it is now; or left to send later, as the server can't be
 * reached or can't take it now.
 */
export type SendOutcome = 'sent' | 'dropped' | 'later'

/**
 * What sending the changes waiting did: how many were saved, how many
 * couldn't be applied, and whether some are left to send later.
 */
export type SendReport = { sent: number; dropped: number; left: boolean }

/** What a page shows of the outbox. */
export type OutboxView = {
  /** The changes waiting, the oldest first, whoever's they are. */
  changes: OutboxChange[]
  /**
   * The last time changes were sent from here or by the worker, by count,
   * and how many of them couldn't be applied.
   */
  sent?: { count: number; dropped: number }
}

/**
 * The service worker's registration, with Background Sync where the
 * browser has it, which TypeScript's own types don't.
 */
export type RegistrationWithSync = ServiceWorkerRegistration & {
  sync?: { register: (tag: string) => Promise<void> }
}
