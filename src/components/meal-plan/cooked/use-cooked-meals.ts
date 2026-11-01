import { useEffect, useState } from 'react'
import { notePlanScope } from '@/hooks/plan-scope'
import { fetchCookedMeals } from '@/utils/meal-plan-api'
import { addDays } from '@/utils/meal-schedule'
import type { Loaded } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'

// How many days each look further back covers
const WINDOW_DAYS = 90

/**
 * The meals cooked on the plan chosen, from the last few months up to
 * `today`, with what looks further back. Loads again when another plan is
 * chosen, or the person joins or leaves a household.
 */
export function useCookedMeals(
  {
    scope,
    householdChanges,
  }: { scope: PlanScopeName; householdChanges: number },
  today: string,
) {
  // The plan chosen, loaded again when the person joins or leaves a household
  const loadKey = `${scope} ${householdChanges}`
  const [loaded, setLoaded] = useState<Loaded>({
    key: loadKey,
    status: 'loading',
  })
  const [loadingEarlier, setLoadingEarlier] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    let cancelled = false
    const since = addDays(today, 1 - WINDOW_DAYS)
    fetchCookedMeals(scope, since, today).then(
      ({ meals, earlier, scope: used }) => {
        if (cancelled) return
        notePlanScope(scope, used)
        setLoaded({
          key: loadKey,
          status: 'ready',
          meals,
          scope: used,
          since,
          earlier,
        })
      },
      () => {
        if (!cancelled) setLoaded({ key: loadKey, status: 'error' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [loadKey, scope, today])

  const loadEarlier = async () => {
    if (loaded.status !== 'ready') return
    const until = addDays(loaded.since, -1)
    const since = addDays(until, 1 - WINDOW_DAYS)
    setError(undefined)
    setLoadingEarlier(true)
    try {
      const older = await fetchCookedMeals(loaded.scope, since, until)
      // Another plan, chosen meanwhile, has its own
      setLoaded(current =>
        current === loaded
          ? {
              ...loaded,
              meals: [...loaded.meals, ...older.meals],
              since,
              earlier: older.earlier,
            }
          : current,
      )
    } catch {
      setError('Earlier meals couldn’t be loaded. Try again.')
    }
    setLoadingEarlier(false)
  }

  const showEarlier = () => {
    void loadEarlier()
  }

  return {
    loaded,
    // Another plan, just chosen, loads under the switch
    switching: loaded.key !== loadKey && loaded.status !== 'loading',
    loadingEarlier,
    /** What went wrong looking further back. */
    error,
    showEarlier,
  }
}
