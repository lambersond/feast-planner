import { useEffect, useState } from 'react'
import { FAILED } from './constants'
import { openShoppingList } from './shopping-list-api'
import { notePlanScope } from '@/hooks/plan-scope'
import { errorMessage } from '@/utils/error-message'
import type { LoadedList } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'

/**
 * The list of the plan `scope` asks for, from `today` on, as it loads. What
 * shows keeps the `loadKey` it was loaded for, until another's loaded.
 */
export function useLoadedList(
  scope: PlanScopeName,
  today: string,
  loadKey: string,
) {
  const [loaded, setLoaded] = useState<LoadedList>({
    key: loadKey,
    status: 'loading',
  })

  // Loads the list, and again when the tab comes back into view, as when
  // it's been checked off on another device, or another plan is chosen
  useEffect(() => {
    let cancelled = false
    const load = async (quietly: boolean) => {
      try {
        const state = await openShoppingList(scope, today)
        if (cancelled) return
        notePlanScope(scope, state.scope)
        setLoaded({ key: loadKey, status: 'ready', state })
      } catch (error_) {
        if (cancelled || quietly) return
        setLoaded({
          key: loadKey,
          status: 'error',
          message: errorMessage(error_, FAILED.load),
        })
      }
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') load(true)
    }

    load(false)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [today, loadKey, scope])

  return [loaded, setLoaded] as const
}
