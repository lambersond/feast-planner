import { SHOPPING_LIST_SENT } from '@/constants/offline'
import { sendWaitingChanges } from '@/utils/shopping-list-outbox/send'
import { outboxStore } from '@/utils/shopping-list-outbox/storage'
import type {
  OutboxStore,
  SendReport,
} from '@/utils/shopping-list-outbox/types'

declare const self: ServiceWorkerGlobalScope

// Who's signed in now, by their id, as the session says, or undefined for
// nobody. Rejects without a connection, or when it can't be told.
async function signedInUser(): Promise<number | undefined> {
  const response = await fetch('/api/auth/session')
  if (!response.ok) throw new Error('Who’s signed in couldn’t be checked')
  const session = await response.json()
  const id = session?.user?.id
  return typeof id === 'number' ? id : undefined
}

// Tells the site's open pages what was sent, so they load the lists again
// and say so
async function tellPages({ sent, dropped }: SendReport) {
  if (sent + dropped === 0) return
  const pages = await self.clients.matchAll({ type: 'window' })
  for (const page of pages) {
    page.postMessage({ type: SHOPPING_LIST_SENT, sent, dropped })
  }
}

/**
 * Sends the shopping list's changes made offline, when Background Sync
 * says the connection's back, as Chrome on Android does even with the app
 * closed: those of whoever's signed in now, and only under their session.
 * Signed out, they wait, and go if someone else signs in. When some are
 * left, as the server can't take them yet, it fails, so Background Sync
 * tries again later. While a page is sending them, it leaves them to it.
 */
export async function syncShoppingList(
  store: OutboxStore = outboxStore(),
): Promise<void> {
  const userId = await signedInUser()
  if (userId === undefined) return
  const report = await sendWaitingChanges(store, userId, tellPages)
  if (report?.left) {
    throw new Error('Some of the shopping list’s changes are left to send')
  }
}
