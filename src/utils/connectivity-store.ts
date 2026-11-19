import {
  afterAnswer,
  afterFailure,
  afterOnline,
  isNetworkError,
  isSavedCopy,
  sitePath,
} from './connectivity'
import type { ConnectionState } from './types'

const START: ConnectionState = { unreachable: false, savedAt: {} }

// What the app's requests to the site have said of reaching it
let state = START
const listeners = new Set<VoidFunction>()
// Told each time a request to the site succeeds
const succeeded = new Set<VoidFunction>()

function update(next: ConnectionState) {
  if (next === state) return
  state = next
  for (const listener of listeners) listener()
}

// Online again, as the browser says, until a request says otherwise
const onOnline = () => update(afterOnline(state))

function noteAnswer(path: string, response: Response) {
  update(afterAnswer(state, path, response))
  if (!response.ok || isSavedCopy(response)) return
  for (const listener of succeeded) listener()
}

/**
 * Whether the app knows it's offline: the browser says so, or the site
 * couldn't be reached by the last request to it, as when a weak signal or
 * a captive Wi-Fi network lets nothing through while the browser says
 * it's online.
 */
export const isAppOffline = () => !navigator.onLine || state.unreachable

/**
 * When the copy saved before that the API's `path` last answered with was
 * saved, as a time, while it's what shows. Undefined once the network
 * answers.
 */
export const savedAtOf = (path: string): number | undefined =>
  state.savedAt[path]

/** Calls `listener` as what's known of the connection changes. */
export function subscribeToConnection(listener: VoidFunction) {
  listeners.add(listener)
  globalThis.addEventListener('online', listener)
  globalThis.addEventListener('offline', listener)
  return () => {
    listeners.delete(listener)
    globalThis.removeEventListener('online', listener)
    globalThis.removeEventListener('offline', listener)
  }
}

/**
 * Calls `listener` each time a request to the site succeeds, from the
 * network, as once the connection's back. Returns how to stop.
 */
export function onRequestSucceeded(listener: VoidFunction) {
  succeeded.add(listener)
  return () => {
    succeeded.delete(listener)
  }
}

/**
 * Follows the app's requests to the site, for what they say of reaching
 * it: one failing for want of a connection, or answered with a copy saved
 * before, says it can't be reached; one answered by the network, that it
 * can, as does the browser saying it's online. Started once, as the app
 * starts. Returns how to stop, which forgets what it learned.
 */
export function watchConnection() {
  const sent = globalThis.fetch
  const watched: typeof fetch = async (input, init) => {
    const path = sitePath(input, location.href)
    try {
      const response = await sent.call(globalThis, input, init)
      if (path !== undefined) noteAnswer(path, response)
      return response
    } catch (error) {
      if (path !== undefined && isNetworkError(error)) {
        update(afterFailure(state))
      }
      throw error
    }
  }
  globalThis.fetch = watched
  globalThis.addEventListener('online', onOnline)
  return () => {
    if (globalThis.fetch === watched) globalThis.fetch = sent
    globalThis.removeEventListener('online', onOnline)
    update(START)
  }
}
