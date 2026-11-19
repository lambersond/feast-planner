import { useSyncExternalStore } from 'react'
import { useSession } from 'next-auth/react'
import { useOffline } from './use-connectivity'
import {
  isSessionUnchecked,
  subscribeToSessionCheck,
} from '@/utils/session-check'

// Pages render on the server, where the session's checked
const checkedOnServer = () => false

/**
 * Whether the person is signed in, as `useSession` says, except that a
 * session that couldn't be checked for want of a connection is 'loading'
 * rather than 'unauthenticated', offline and until it's checked online:
 * nobody is taken for signed out, and sent away from the page they're on,
 * for want of a connection.
 */
export function useSessionStatus() {
  const { status } = useSession()
  const offline = useOffline()
  const unchecked = useSyncExternalStore(
    subscribeToSessionCheck,
    isSessionUnchecked,
    checkedOnServer,
  )
  return status === 'unauthenticated' && (offline || unchecked)
    ? 'loading'
    : status
}
