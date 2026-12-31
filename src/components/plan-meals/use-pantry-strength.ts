import { useMemo } from 'react'
import {
  atHomeNotes,
  panelNotes,
  pantryStatus,
  weighByPantry,
} from './utils/pantry'
import { useCountedRecipes } from '@/components/pantry-suggestions/use-counted-recipes'
import type { PantryStrength } from './types'

// Before the recipes are counted, or while the pantry doesn't count: the
// same each time, so what's worked out from them isn't worked out again
const NO_PICK_NOTES: ReadonlyMap<number, string> = new Map()
const evenly = () => 1

/**
 * How much the pantry counts in picking, at the stop `chosen`, on `today`.
 * The pantry loads as the planner opens, so an empty one, with only what's
 * always here, counts not at all, `stop`, leaving the stop chosen for when
 * it has something. The recipe needs load only while it counts, and every
 * recipe in the library is counted against it, so changing the tags or the
 * stop counts nothing again.
 *
 * Gives where counting is; `weigh`, how likely the pantry makes each recipe
 * to be picked, once counted, and evenly until then; `notes`, under
 * picking, on what isn't counted, or that the pantry couldn't be checked;
 * `pickNotes`, what the pantry has of each recipe using something at home,
 * by id, once counted; and `retry`, which loads again the pantry or the
 * needs, whichever failed, only while that's why the pantry couldn't be
 * checked.
 */
export function usePantryStrength(chosen: PantryStrength, today: string) {
  const { pantry, fresh, needs, counted, offline } = useCountedRecipes(
    true,
    today,
    chosen !== 'not-at-all',
  )
  const status = pantryStatus(
    chosen,
    pantry.status,
    offline,
    fresh,
    needs.status,
  )
  const stop = status === 'empty' ? 'not-at-all' : chosen
  const ready = status === 'ready'
  const weigh = useMemo(
    () => (ready ? weighByPantry(stop, counted) : evenly),
    [ready, stop, counted],
  )
  // Online, only a failure is why it's not checked, and Try again loads
  // again what failed: the pantry, or else the needs, as they load only once
  // it has; offline, it loads again once the connection's back
  const failed = status === 'unchecked' && !offline
  const retry = pantry.status === 'error' ? pantry.retry : needs.retry
  const pickNotes = useMemo(
    () => (ready ? atHomeNotes(counted, today) : NO_PICK_NOTES),
    [ready, counted, today],
  )
  return {
    status,
    stop,
    weigh,
    notes: panelNotes(status, needs.partial),
    pickNotes,
    retry: failed ? retry : undefined,
  }
}
