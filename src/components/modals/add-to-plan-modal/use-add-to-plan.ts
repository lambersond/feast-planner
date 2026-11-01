import { useState } from 'react'
import { planFailure } from '../utils'
import { slotFor } from './utils'
import { useNow } from '@/hooks/use-now'
import { useMealPlanApis, useMealTimesTaken } from '@/hooks/use-planned-meals'
import { openMealTimes, planningDays, toDateKey } from '@/utils/meal-schedule'
import type { AddToPlanProps } from './types'
import type { MealTime } from '@/utils/types'

/**
 * When to have the recipe, and adding it then. It starts on the next open
 * meal of the kind its tags suggest, until `move` chooses another. Once it's
 * added, `onAdded` is called with the meal it was added to.
 */
export function useAddToPlan(
  recipe: AddToPlanProps['recipe'],
  onAdded: (time: MealTime) => void,
) {
  const taken = useMealTimesTaken()
  const { planMeals } = useMealPlanApis()
  const now = useNow()
  const [chosen, setChosen] = useState<MealTime>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  const today = toDateKey(now)
  const slot = slotFor(recipe.tags)
  // Until another is chosen, the next open meal of the kind it suits
  const [firstOpen = { date: today, slot }] = openMealTimes(1, {
    start: today,
    slots: [slot],
    taken,
    now,
  })
  const time = chosen ?? firstOpen
  // The days to choose from, reaching as far as the day chosen
  const days = planningDays(today, time.date)

  const move = (change: Partial<MealTime>) => {
    setError(undefined)
    setChosen({ ...time, ...change })
  }

  const add = async () => {
    setError(undefined)
    setSaving(true)
    try {
      await planMeals([{ recipeId: recipe.id, ...time }])
      onAdded(time)
    } catch (error_) {
      setError(
        planFailure(error_, 'It couldn’t be added to your plan. Try again.'),
      )
      setSaving(false)
    }
  }

  return { time, days, move, saving, error, add }
}
