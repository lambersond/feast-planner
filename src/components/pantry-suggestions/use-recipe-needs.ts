import { useEffect, useRef, useState } from 'react'
import { usePlanToLoad } from '@/hooks/plan-scope'
import { useOffline } from '@/hooks/use-connectivity'
import { isAppOffline } from '@/utils/connectivity-store'
import { fetchRecipeNeeds } from '@/utils/pantry-api'
import type { LoadedNeeds, NeedsStatus } from './types'
import type { RecipeNeeds } from '@/schemas/types'

// What's counted before the needs load: the same each time, so what's
// worked out from them isn't worked out again
const NO_NEEDS: RecipeNeeds['recipes'] = []

const LOADING: LoadedNeeds = { status: 'loading' }

// Where the needs are: not asked for, loaded, or else waiting for a
// connection, as nothing's kept of them offline, loading, or failed
function needsStatus(
  enabled: boolean,
  offline: boolean,
  loaded: LoadedNeeds,
): NeedsStatus {
  if (!enabled) return 'idle'
  if (loaded.status === 'ready') return 'ready'
  return offline ? 'offline' : loaded.status
}

/**
 * What each recipe in the person's library needs, to count against the
 * pantry, loaded once `enabled`: as the pantry has something to count.
 * They load again quietly when the tab comes back into view, as after a
 * recipe was changed elsewhere, and when the person joins or leaves a
 * household, keeping what shows if that fails. Nothing's kept of them
 * offline, so without a connection, until they've loaded, they wait for
 * one, and `status` says so. After failing, they're loading again once
 * turned back on or back online. `retry` loads them again after they
 * failed; `reload` loads them again quietly, as once a recipe's added.
 */
export function useRecipeNeeds(enabled: boolean) {
  const { householdChanges } = usePlanToLoad()
  const offline = useOffline()
  const [loaded, setLoaded] = useState<LoadedNeeds>(LOADING)
  // Counts the times they were asked for again: after failing, or once a
  // recipe's added
  const [asks, setAsks] = useState(0)
  // Whether they've loaded, so loading again is quiet
  const hasLoaded = useRef(false)
  // Whether they're asked for, so after failing, turning back on or the
  // connection coming back says they're loading again, as they are
  const asking = enabled && !offline
  const [wasAsking, setWasAsking] = useState(asking)
  if (asking !== wasAsking) {
    setWasAsking(asking)
    if (asking && loaded.status === 'error') setLoaded(LOADING)
  }

  useEffect(() => {
    if (!enabled || offline) return
    let cancelled = false
    const load = async (quietly: boolean) => {
      try {
        const needs = await fetchRecipeNeeds()
        if (cancelled) return
        hasLoaded.current = true
        setLoaded({ status: 'ready', needs })
      } catch {
        // Offline, they load once the connection's back, and loading
        // again quietly keeps what shows
        if (!cancelled && !quietly && !isAppOffline()) {
          setLoaded({ status: 'error' })
        }
      }
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load(true)
    }

    void load(hasLoaded.current)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [enabled, offline, householdChanges, asks])

  const retry = () => {
    setLoaded(LOADING)
    setAsks(count => count + 1)
  }
  const reload = () => setAsks(count => count + 1)

  const ready = loaded.status === 'ready'
  return {
    status: needsStatus(enabled, offline, loaded),
    needs: ready ? loaded.needs.recipes : NO_NEEDS,
    partial: ready && loaded.needs.partial,
    retry,
    reload,
  }
}
