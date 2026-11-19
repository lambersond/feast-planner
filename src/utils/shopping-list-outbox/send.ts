import { changeRequest, outcomeOf } from './utils'
import type {
  OutboxChange,
  OutboxStore,
  SendOutcome,
  SendReport,
  ShoppingListChange,
} from './types'

// Held by whoever's sending, a page or the service worker, so changes go
// once each, in order
const SENDING = 'feast-planner-shopping-list-outbox'

// Where a browser has no Web Locks, one at a time in this page
let sendingHere = false

/** Sends a change to the API. Rejects, as fetch does, without a connection. */
export const sendChange = (change: ShoppingListChange) =>
  fetch(...changeRequest(change))

// What became of a change sent. A change whose request reached the server
// but whose answer was lost is sent again, which is safe: a check sets it
// checked or not, an add of what's on the list already adds nothing, and a
// remove of what's gone is answered 404 and dropped.
async function sendOne(change: OutboxChange): Promise<SendOutcome> {
  try {
    const response = await sendChange(change)
    return outcomeOf(response.status)
  } catch {
    return 'later'
  }
}

// Sends the oldest change, and the next, until none are left or one has to
// wait. Another person's is never sent under this one's session, and goes.
async function sendInOrder(
  store: OutboxStore,
  userId: number,
): Promise<SendReport> {
  const report: SendReport = { sent: 0, dropped: 0, left: false }
  for (let [next] = await store.all(); next; [next] = await store.all()) {
    if (next.userId === userId) {
      const outcome = await sendOne(next)
      if (outcome === 'later') return { ...report, left: true }
      report[outcome] += 1
    }
    await store.remove(next.id)
  }
  return report
}

// Does `work` unless it's being done already, here, in another tab or by
// the worker. Undefined when it is.
async function onlyOne<T>(work: () => Promise<T>): Promise<T | undefined> {
  const locks = globalThis.navigator?.locks
  if (locks) {
    return locks.request(SENDING, { ifAvailable: true }, lock =>
      lock ? work() : undefined,
    )
  }
  if (sendingHere) return
  sendingHere = true
  try {
    return await work()
  } finally {
    sendingHere = false
  }
}

/**
 * Sends the person with the id `userId`'s changes waiting in `store`, the
 * oldest first, each taken out once the server's answered it: saved, or
 * dropped when it can't be applied. It stops at one the server can't take
 * now, or without a connection, leaving it and the rest for later. Then
 * `after` is told what was done, before anyone else can send, and changes
 * kept meanwhile, which couldn't be sent then, are sent in turn. Only one
 * sends at a time, in a page or the worker: the report, of all it did, is
 * undefined when another was sending.
 */
export function sendWaitingChanges(
  store: OutboxStore,
  userId: number,
  after: (report: SendReport) => Promise<void> = async () => {},
) {
  return onlyOne(async () => {
    const done: SendReport = { sent: 0, dropped: 0, left: false }
    let waiting = true
    while (waiting) {
      const report = await sendInOrder(store, userId)
      await after(report)
      done.sent += report.sent
      done.dropped += report.dropped
      done.left = report.left
      // Kept as `after` ran, as the lists loaded again, so not sent then
      const kept = await store.all()
      waiting = !report.left && kept.length > 0
    }
    return done
  })
}
