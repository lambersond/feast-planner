import { sendWaitingChanges } from './send'
import { outboxStore } from './storage'
import { SHOPPING_LIST_SYNC } from '@/constants/offline'
import type {
  KeptChange,
  OutboxView,
  RegistrationWithSync,
  SendReport,
} from './types'

const EMPTY: OutboxView = { changes: [] }

// What this page shows of the outbox
let view = EMPTY
let sentCount = 0
const listeners = new Set<VoidFunction>()
// Loads again what shows the lists, once changes were sent, before their
// marks go
const reloads = new Set<() => Promise<unknown>>()

function show(next: OutboxView) {
  view = next
  for (const listener of listeners) listener()
}

/** Calls `listener` as what's waiting in the outbox changes. */
export function subscribeToOutbox(listener: VoidFunction) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** What this page shows of the outbox. */
export const outboxView = () => view

/** What's shown before the outbox is read, as on the server. */
export const emptyOutboxView = () => EMPTY

/** Reads what's waiting in the outbox again, as when the app starts. */
export async function refreshOutbox() {
  show({ ...view, changes: await outboxStore().all() })
}

// Has the service worker send what's waiting once there's a connection,
// even with the app closed, where the browser can, as Chrome on Android
function askToSendLater() {
  try {
    if (!navigator.serviceWorker?.controller) return
    navigator.serviceWorker.ready
      .then(registration =>
        (registration as RegistrationWithSync).sync?.register(
          SHOPPING_LIST_SYNC,
        ),
      )
      .catch(() => {})
  } catch {
    // As in a sandboxed frame, where reading navigator.serviceWorker throws
  }
}

/**
 * Keeps a change on the device, to send once there's a connection, where
 * it shows straight away as waiting.
 */
export async function keepChange(change: KeptChange) {
  await outboxStore().add(change)
  await refreshOutbox()
  askToSendLater()
}

/** Deletes every change waiting, as when someone signs out. */
export async function clearOutbox() {
  await outboxStore().clear()
  show(EMPTY)
}

/**
 * Has `reload` load what shows the lists again once changes were sent,
 * before their marks go, so they don't flicker back. Returns how to stop.
 */
export function onChangesSent(reload: () => Promise<unknown>) {
  reloads.add(reload)
  return () => {
    reloads.delete(reload)
  }
}

/**
 * Once changes were sent, from here, another tab or by the worker: when
 * some this page shows as waiting have gone, the lists load again, then
 * the marks go. What was sent here, or by the worker, as `report` says, is
 * said.
 */
export async function afterSending(
  report?: Pick<SendReport, 'sent' | 'dropped'>,
) {
  const left = await outboxStore().all()
  const gone = view.changes.some(
    change => !left.some(other => other.id === change.id),
  )
  if (gone) await Promise.allSettled([...reloads].map(reload => reload()))
  const sentHere = report && report.sent + report.dropped > 0
  if (sentHere) sentCount += 1
  show({
    changes: await outboxStore().all(),
    sent: sentHere ? { count: sentCount, dropped: report.dropped } : view.sent,
  })
}

/**
 * Sends the person with the id `userId`'s changes waiting, from this page,
 * unless they're being sent already. What goes wrong, as when the outbox
 * can't be read, is only logged: they're sent the next time.
 */
export async function sendFromHere(userId: number) {
  try {
    await sendWaitingChanges(outboxStore(), userId, afterSending)
  } catch (error) {
    console.error('The shopping list’s changes couldn’t be sent', error)
  }
}
