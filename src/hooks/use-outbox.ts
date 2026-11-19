import { useSyncExternalStore } from 'react'
import {
  emptyOutboxView,
  outboxView,
  subscribeToOutbox,
} from '@/utils/shopping-list-outbox/outbox'

/**
 * The shopping list's changes waiting on this device to be sent, and the
 * last time some were, as they change.
 */
export const useOutboxView = () =>
  useSyncExternalStore(subscribeToOutbox, outboxView, emptyOutboxView)
