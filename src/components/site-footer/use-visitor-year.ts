import { useSyncExternalStore } from 'react'

// Whether the page is in the browser has nothing to wait for
const stopWaiting = () => {}
const subscribe = () => stopWaiting
const inBrowser = () => true
const onServer = () => false

/**
 * The year on the visitor's clock: nothing while the page renders on the
 * server, which may have built it last year, or while the browser takes
 * over what it rendered, so the two match.
 */
export function useVisitorYear(): number | undefined {
  return useSyncExternalStore(subscribe, inBrowser, onServer)
    ? new Date().getFullYear()
    : undefined
}
