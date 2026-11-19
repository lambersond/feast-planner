import { isNetworkError } from './connectivity'
import { isAppOffline } from './connectivity-store'
import { OFFLINE_MESSAGE } from '@/constants/offline'

/**
 * What to say when something failed: that it was for want of a connection,
 * as when the request couldn't reach the site or the app knows it's
 * offline, and to try again once connected, or else `message`.
 */
export const failureMessage = (error: unknown, message: string) =>
  isNetworkError(error) || isAppOffline() ? OFFLINE_MESSAGE : message

/**
 * What went wrong, as the error says it, or `fallback` when it doesn't.
 * For want of a connection, as when the app knows it's offline, it says
 * so, and to try again once connected.
 */
export const errorMessage = (error: unknown, fallback: string) =>
  failureMessage(error, error instanceof Error ? error.message : fallback)
