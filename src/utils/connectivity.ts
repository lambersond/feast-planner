import { SAVED_COPY_HEADER } from '@/constants/offline'
import type { ConnectionState } from './types'

/**
 * Whether a request failed for want of a connection, as fetch says by
 * rejecting with a TypeError.
 */
export const isNetworkError = (error: unknown) => error instanceof TypeError

/**
 * Whether an answer is a copy the service worker saved before, as when the
 * network didn't answer in time.
 */
export const isSavedCopy = (response: Response) =>
  response.headers?.has(SAVED_COPY_HEADER) ?? false

/**
 * The path of a request to the site of the page at `page`, or undefined for
 * another site's.
 */
export function sitePath(input: RequestInfo | URL, page: string) {
  const address =
    typeof input === 'object' && 'url' in input ? input.url : input
  try {
    const url = new URL(address, page)
    return url.origin === new URL(page).origin ? url.pathname : undefined
  } catch {
    return
  }
}

/**
 * What's known once the site's `path` answered: reached, unless it's a copy
 * saved before, which says when it was saved. Two copies of one path, as of
 * two lists, are as old as the older.
 */
export function afterAnswer(
  state: ConnectionState,
  path: string,
  response: Response,
): ConnectionState {
  if (isSavedCopy(response)) {
    const at = Date.parse(response.headers.get('date') ?? '')
    if (Number.isNaN(at)) return { ...state, unreachable: true }
    const older = Math.min(at, state.savedAt[path] ?? at)
    return { unreachable: true, savedAt: { ...state.savedAt, [path]: older } }
  }
  if (!state.unreachable && !(path in state.savedAt)) return state
  const savedAt = Object.fromEntries(
    Object.entries(state.savedAt).filter(([saved]) => saved !== path),
  )
  return { unreachable: false, savedAt }
}

/** What's known once a request to the site failed for want of a connection. */
export const afterFailure = (state: ConnectionState): ConnectionState =>
  state.unreachable ? state : { ...state, unreachable: true }

/**
 * What's known once the browser says it's online again: that the site can
 * be reached, until a request says otherwise.
 */
export const afterOnline = (state: ConnectionState): ConnectionState =>
  state.unreachable ? { ...state, unreachable: false } : state
