import { useEffect, useState } from 'react'
import { householdListScope } from './both-lists'
import { FAILED } from './constants'
import { openShoppingLists } from './shopping-list-api'
import { notePlanScope } from '@/hooks/plan-scope'
import { errorMessage } from '@/utils/error-message'
import type { LoadedLists } from './types'

/**
 * The household's list and the person's own, from `today` on, as they
 * load together. What shows keeps the `loadKey` it was loaded for, until
 * the lists for another are loaded.
 */
export function useLoadedLists(today: string, loadKey: string) {
  const [loaded, setLoaded] = useState<LoadedLists>({
    key: loadKey,
    status: 'loading',
  })

  // Loads the lists, and again when the tab comes back into view, as when
  // they've been checked off on another device
  useEffect(() => {
    let cancelled = false
    const load = async (quietly: boolean) => {
      try {
        const lists = await openShoppingLists(today)
        if (cancelled) return
        // Whether the person's in a household, as its list says
        const used = householdListScope(lists)
        if (used) notePlanScope('household', used)
        // Catching up keeps the lists shown when part of them can't be
        // loaded, but not that none could be
        const keep = quietly && lists.failed !== undefined
        setLoaded(shown =>
          keep && shown.status === 'ready'
            ? shown
            : { key: loadKey, status: 'ready', lists },
        )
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
  }, [today, loadKey])

  return [loaded, setLoaded] as const
}
