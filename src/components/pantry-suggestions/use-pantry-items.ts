import { useEffect, useState } from 'react'
import { useOffline } from '@/hooks/use-connectivity'
import { isAppOffline } from '@/utils/connectivity-store'
import { fetchPantry } from '@/utils/pantry-api'
import type { LoadedPantry } from './types'

const LOADING: LoadedPantry = { status: 'loading' }
const FAILED: LoadedPantry = { status: 'error' }

/**
 * The pantry as of `today`, to count recipes against, loaded once
 * `enabled`, and again as the connection comes and goes: offline, it's the
 * copy saved before, if there is one, and once back, as it is now. After
 * failing, it's loading again once turned back on or back online, and
 * `retry` loads it again.
 */
export function usePantryItems(enabled: boolean, today: string) {
  const offline = useOffline()
  const [pantry, setPantry] = useState<LoadedPantry>(LOADING)
  // Counts the times it was asked for again after failing
  const [asks, setAsks] = useState(0)
  // Whether it's asked for, so after failing, turning back on or the
  // connection coming back says it's loading again, as it is
  const asking = enabled && !offline
  const [wasAsking, setWasAsking] = useState(asking)
  if (asking !== wasAsking) {
    setWasAsking(asking)
    if (asking && pantry.status === 'error') setPantry(LOADING)
  }

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    fetchPantry(today).then(
      ({ items }) => {
        if (!cancelled) setPantry({ status: 'ready', items })
      },
      () => {
        // Offline, it loads once the connection's back, and once loaded,
        // what shows stays
        if (cancelled || isAppOffline()) return
        setPantry(shown => (shown.status === 'ready' ? shown : FAILED))
      },
    )
    return () => {
      cancelled = true
    }
  }, [enabled, today, offline, asks])

  const retry = () => {
    setPantry(LOADING)
    setAsks(count => count + 1)
  }

  return { ...pantry, retry }
}
