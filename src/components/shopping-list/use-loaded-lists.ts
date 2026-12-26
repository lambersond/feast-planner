import { useEffect, useRef, useState } from 'react'
import { householdListScope } from './both-lists'
import { FAILED } from './constants'
import { openShoppingLists } from './shopping-list-api'
import { withLastPantry } from './utils'
import { notePlanScope } from '@/hooks/plan-scope'
import { isAppOffline } from '@/utils/connectivity-store'
import { errorMessage } from '@/utils/error-message'
import { onChangesSent } from '@/utils/shopping-list-outbox/outbox'
import type { CountChange, LoadedLists } from './types'

// How long after the last change saved online, or a list made, the lists
// load again, quietly
const CATCH_UP_MS = 2000

/**
 * The household's list and the person's own, from `today` on, as they
 * load together. What shows keeps the `loadKey` it was loaded for, until
 * the lists for another are loaded. With how to have them load again,
 * quietly, once changes saved online settle, and how to count a change to
 * the pantry, so lists that load meanwhile keep the pantry shown.
 */
export function useLoadedLists(today: string, loadKey: string) {
  const [loaded, setLoaded] = useState<LoadedLists>({
    key: loadKey,
    status: 'loading',
  })
  const catchUpLater = useRef<VoidFunction>(undefined)
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Counts each change to the pantry as it starts and once it's settled,
  // as the pantry page does, so lists that started loading before it
  // don't show the pantry as it was before it
  const pantryChanges = useRef(0)

  // Loads the lists, and again when the tab comes back into view, as when
  // they've been checked off on another device, and once changes made
  // offline were sent
  useEffect(() => {
    let cancelled = false
    const load = async (quietly: boolean) => {
      const before = pantryChanges.current
      try {
        const lists = await openShoppingLists(today, later)
        if (cancelled) return
        const changed = pantryChanges.current !== before
        // Whether the person's in a household, as its list says
        const used = householdListScope(lists)
        if (used) notePlanScope('household', used)
        // Catching up keeps the lists shown when part of them can't be
        // loaded, but not that none could be; and offline, when what loads
        // is the copy saved before, which is no newer than what shows. When
        // only the pantry can't be, or it changed here meanwhile, it keeps
        // the pantry shown.
        const keep = quietly && (lists.failed !== undefined || isAppOffline())
        setLoaded(shown => {
          if (keep && shown.status === 'ready') return shown
          const next =
            quietly || changed ? withLastPantry(lists, shown, changed) : lists
          return { key: loadKey, status: 'ready', lists: next }
        })
      } catch (error_) {
        if (cancelled || quietly) return
        setLoaded({
          key: loadKey,
          status: 'error',
          message: errorMessage(error_, FAILED.load),
        })
      }
    }
    // Once changes were saved online, or a list made, the lists load again
    // when they settle, or as the page is left or hidden, so the copy the
    // service worker saves of them, which shows offline, has them
    const catchUpNow = () => {
      if (waiting.current === undefined) return
      clearTimeout(waiting.current)
      waiting.current = undefined
      void load(true)
    }
    function later() {
      clearTimeout(waiting.current)
      waiting.current = setTimeout(catchUpNow, CATCH_UP_MS)
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') load(true)
      else catchUpNow()
    }

    load(false)
    catchUpLater.current = later
    const stopReloading = onChangesSent(() => load(true))
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      catchUpNow()
      cancelled = true
      stopReloading()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [today, loadKey])

  const catchUp = () => catchUpLater.current?.()

  const countPantryChange: CountChange = async change => {
    pantryChanges.current += 1
    try {
      return await change
    } finally {
      pantryChanges.current += 1
    }
  }

  return [loaded, setLoaded, catchUp, countPantryChange] as const
}
