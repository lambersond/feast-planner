import { useSession } from 'next-auth/react'
import { useOffline } from '@/hooks/use-connectivity'
import { useOutboxView } from '@/hooks/use-outbox'
import { isNetworkError } from '@/utils/connectivity'
import { keepChange, sendFromHere } from '@/utils/shopping-list-outbox/outbox'
import type { ShoppingListChange } from '@/utils/shopping-list-outbox/types'

/**
 * The signed-in person's changes to the lists waiting on this device to
 * sync, and saving another: sent straight away, or kept on the device to
 * send once there's a connection, where it shows as waiting.
 */
export function useListOutbox() {
  const userId = useSession().data?.user?.id
  const offline = useOffline()
  const { changes } = useOutboxView()
  const waiting = changes.filter(change => change.userId === userId)
  // Offline, a change is kept; so it is behind changes still waiting, so
  // they're all sent in the order they were made
  const keeps = offline || waiting.length > 0

  // Sent in turn straight away, unless the browser says it's offline:
  // when only a request said so, the site may be reached again by now, and
  // sending is what finds out
  const keep = async (change: ShoppingListChange) => {
    if (userId === undefined) throw new Error('Nobody’s signed in to keep it')
    await keepChange({ ...change, userId, at: Date.now() })
    if (navigator.onLine) void sendFromHere(userId)
  }

  /**
   * Saves a change: sent with `request`, or kept on the device to send in
   * turn, offline, behind changes still waiting, or when the connection
   * fails as it's sent. What `request` returns, or undefined once kept.
   */
  const save = async <T>(
    change: ShoppingListChange,
    request: () => Promise<T>,
  ): Promise<T | undefined> => {
    if (keeps) {
      await keep(change)
      return
    }
    try {
      return await request()
    } catch (error) {
      if (!isNetworkError(error)) throw error
      await keep(change)
    }
  }

  return { waiting, save }
}
