import { useSyncExternalStore } from 'react'
import {
  isAppOffline,
  savedAtOf,
  subscribeToConnection,
} from '@/utils/connectivity-store'

// Pages render on the server, which is taken to be online
const onServer = () => false

/**
 * Whether the app knows it's offline: when the browser says so, or a
 * request to the site couldn't reach it, or was answered with a copy saved
 * before; online again when the browser says so, or a request reaches it.
 */
export function useOffline() {
  return useSyncExternalStore(subscribeToConnection, isAppOffline, onServer)
}

/**
 * When the copy saved before that the API's `path` last answered with was
 * saved, as a time, while it's what shows offline.
 */
export function useSavedAt(path: string) {
  // Nothing's known of on the server, where no request is followed
  const savedAt = () => savedAtOf(path)
  return useSyncExternalStore(subscribeToConnection, savedAt, savedAt)
}
