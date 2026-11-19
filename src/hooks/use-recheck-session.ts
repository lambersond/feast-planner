import { useEffect, useRef } from 'react'
import { getSession, useSession } from 'next-auth/react'
import { useOffline } from './use-connectivity'
import { isAppOffline } from '@/utils/connectivity-store'
import { reloadPage } from '@/utils/page-load'
import { isSessionUnchecked, noteSessionUnchecked } from '@/utils/session-check'

/**
 * Checks who's signed in again once the connection's back, when next-auth
 * took the person for signed out offline, as its check couldn't reach the
 * site with no copy of it saved: it doesn't check again by itself. Signed
 * in, the app loads again, as it was; signed out, the pages say so.
 */
export function useRecheckSession() {
  const { status } = useSession()
  const offline = useOffline()
  const last = useRef(status)

  useEffect(() => {
    const before = last.current
    last.current = status
    if (status === 'authenticated') noteSessionUnchecked(false)
    if (status !== 'unauthenticated') return
    if (offline) {
      // Taken for signed out offline, rather than signed out before
      if (before !== 'unauthenticated') noteSessionUnchecked(true)
      return
    }
    if (!isSessionUnchecked()) return

    let cancelled = false
    // Offline again, it's checked once the connection's back again
    void getSession({ broadcast: false }).then(session => {
      if (cancelled || isAppOffline()) return
      if (session) reloadPage()
      else noteSessionUnchecked(false)
    })
    return () => {
      cancelled = true
    }
  }, [status, offline])
}
