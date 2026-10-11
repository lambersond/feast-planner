import { useNow } from './use-now'
import { useMealHistory, useUpcomingMeals } from './use-planned-meals'
import { dayLabel, daysBetween, toDateKey } from '@/utils/meal-schedule'
import { FRESH_AFTER_DAYS, varietyWeight } from '@/utils/pick-meals'

/**
 * How picking favors variety: recipes already on the plan, or had lately,
 * are less likely to come up, so the same ones aren't picked week after
 * week. When one does come up, `repeatNote` says why it might seem a repeat.
 */
export function useVariety() {
  const upcoming = useUpcomingMeals()
  const history = useMealHistory()
  const now = useNow()
  const today = toDateKey(now)
  const planned = new Set(upcoming.map(meal => meal.recipe.id))

  /** How likely a recipe is to be picked, against 1 for one not had lately. */
  const weigh = (recipe: { id: number }) => {
    if (planned.has(recipe.id)) return varietyWeight(0)
    const had = history.get(recipe.id)
    return varietyWeight(had && daysBetween(had.lastHad, today))
  }

  /** Why a recipe might seem a repeat: it's planned already, or was had lately. */
  const repeatNote = (recipeId: number) => {
    const plannedFor = upcoming.find(meal => meal.recipe.id === recipeId)
    if (plannedFor) {
      return `It’s on your plan for ${dayLabel(plannedFor.date, now)} too`
    }
    const had = history.get(recipeId)
    if (!had) return
    const days = daysBetween(had.lastHad, today)
    if (days >= FRESH_AFTER_DAYS) return
    if (days <= 0) return 'You had it today'
    return `You had it ${days === 1 ? 'yesterday' : `${days} days ago`}`
  }

  return { weigh, repeatNote }
}
