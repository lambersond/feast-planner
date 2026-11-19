import { useEffect } from 'react'
import { SHOPPING_LIST_SENT } from '@/constants/offline'
import { onRequestSucceeded } from '@/utils/connectivity-store'
import {
  afterSending,
  outboxView,
  refreshOutbox,
  sendFromHere,
} from '@/utils/shopping-list-outbox/outbox'

// The service worker's messages, where the page has one
function workerMessages() {
  try {
    return navigator.serviceWorker
  } catch {
    // As in a sandboxed frame, where reading navigator.serviceWorker throws
  }
}

// How often changes still waiting are tried again while the browser says
// it's online, as when only a request said the site couldn't be reached,
// and nothing else may ask it again
const RETRY_MS = 15_000

/**
 * Sends the shopping list's changes made offline by the person signed in,
 * with the id `userId`, once the connection's back: as the app starts, as
 * the browser says it's online, as the app comes back into view, after a
 * request succeeds while some are waiting, and every 15 seconds while some
 * are and the browser says it's online. Where the service worker sent
 * them, as Background Sync had it, the lists show what it did.
 */
export function useSendWaitingChanges(userId: number | undefined) {
  useEffect(() => {
    if (userId === undefined) return

    const send = () => void sendFromHere(userId)
    const onVisible = () => {
      if (document.visibilityState === 'visible') send()
    }
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== SHOPPING_LIST_SENT) return
      afterSending(event.data).catch(() => {})
    }
    const sendWaiting = () => {
      if (outboxView().changes.length > 0) send()
    }
    const stopFollowing = onRequestSucceeded(sendWaiting)
    const retrying = setInterval(() => {
      if (navigator.onLine) sendWaiting()
    }, RETRY_MS)

    // As the app starts
    refreshOutbox().then(send, () => {})
    globalThis.addEventListener('online', send)
    document.addEventListener('visibilitychange', onVisible)
    workerMessages()?.addEventListener('message', onMessage)
    return () => {
      stopFollowing()
      clearInterval(retrying)
      globalThis.removeEventListener('online', send)
      document.removeEventListener('visibilitychange', onVisible)
      workerMessages()?.removeEventListener('message', onMessage)
    }
  }, [userId])
}
