import { use, useEffect } from 'react'
import { PlannedMealsContext } from './planned-meals-context'
import { usePlannedMealsStatus } from './use-planned-meals'
import { toDateKey } from '@/utils/meal-schedule'
import {
  canSaveInBackground,
  plannedRecipePages,
  savePages,
} from '@/utils/save-planned-recipes'

// Once the browser has nothing else to do, or after a second where it
// can't say
function whenIdle(then: VoidFunction) {
  if ('requestIdleCallback' in globalThis) {
    const id = requestIdleCallback(then)
    return () => cancelIdleCallback(id)
  }
  const id = setTimeout(then, 1000)
  return () => clearTimeout(id)
}

/**
 * Saves the recipes on the plan for the week ahead, with their photos, for
 * offline, so tonight's recipe opens without a connection even if it was
 * never opened: once the plan has loaded, while the browser's idle, online
 * and not saving data. Each is saved again only after 12 hours.
 */
export function useSavePlannedRecipes() {
  const meals = use(PlannedMealsContext)
  const status = usePlannedMealsStatus()
  // As one string, so the same pages don't start saving again
  const pages = plannedRecipePages(meals, toDateKey(new Date())).join(' ')

  useEffect(() => {
    if (status !== 'ready' || !pages || !canSaveInBackground()) return

    let cancelled = false
    const stopWaiting = whenIdle(() => {
      void savePages(pages.split(' '), () => cancelled)
    })
    return () => {
      cancelled = true
      stopWaiting()
    }
  }, [status, pages])
}
