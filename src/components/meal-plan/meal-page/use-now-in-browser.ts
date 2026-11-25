import { useSyncExternalStore } from 'react'
import { useNow } from '@/hooks/use-now'

// Whether the page is in the browser has nothing to wait for
const stopWaiting = () => {}
const subscribe = () => stopWaiting
const inBrowser = () => true
const onServer = () => false

/**
 * The time where the person is, kept up to date: nothing while the page
 * renders on the server, whose clock can be in another time zone, or while
 * the browser takes over what it rendered, so the two match.
 */
export function useNowInBrowser(): Date | undefined {
  const now = useNow()
  return useSyncExternalStore(subscribe, inBrowser, onServer) ? now : undefined
}
