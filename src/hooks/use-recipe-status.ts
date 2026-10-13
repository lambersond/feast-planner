import { useMemo } from 'react'
import { useNow } from './use-now'
import { useUpcomingMeals } from './use-planned-meals'
import {
  compareMealTimes,
  dayLabel,
  daysBetween,
  dayName,
  isMealOver,
  type MealTime,
  toDateKey,
} from '@/utils/meal-schedule'

// Such as "tonight", "tomorrow", "Wednesday", or "Sat, Oct 24" a week or
// more away, when a weekday alone would be unclear
function when({ date, slot }: MealTime, now: Date) {
  const days = daysBetween(toDateKey(now), date)
  if (days === 0) return slot === 'dinner' ? 'tonight' : 'today'
  if (days === 1) return 'tomorrow'
  if (days < 7) return dayName(date, now)
  return dayLabel(date, now)
}

/**
 * Each planned recipe's status line, such as "On your plan tomorrow", by
 * recipe id, from the next meal it's planned for. Recipes that aren't
 * coming up have none.
 */
export function useRecipeStatus(): Map<number, string> {
  const meals = useUpcomingMeals()
  const now = useNow()

  return useMemo(() => {
    const next = new Map<number, MealTime>()
    for (const meal of meals) {
      if (isMealOver(meal, now)) continue
      const soonest = next.get(meal.recipeId)
      if (!soonest || compareMealTimes(meal, soonest) < 0) {
        next.set(meal.recipeId, meal)
      }
    }
    return new Map(
      [...next].map(([id, time]) => [id, `On your plan ${when(time, now)}`]),
    )
  }, [meals, now])
}
