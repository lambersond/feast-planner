import { useRef, useState } from 'react'
import { useBusy } from '../hooks/use-busy'
import { useFocusAfterRender } from '../hooks/use-focus-after-render'
import {
  moreButtonAfterRemoval,
  moreButtonIndex,
  moreButtonOf,
} from '../utils/meal-buttons'
import { mealKey } from '../utils/meals'
import {
  useMealPlanApis,
  usePlannedMealsScope,
} from '@/hooks/use-planned-meals'
import { errorMessage } from '@/utils/error-message'
import { mealName, toDateKey } from '@/utils/meal-schedule'
import type { usePastMeals } from '../hooks/use-past-meals'
import type { CookMeal, RemovedFrom, RemoveMeal } from '../types'
import type { Cooked } from './types'
import type { MealTime } from '@/utils/types'

/**
 * What the week's buttons do for the week starting `start`: take a dish off
 * the plan, mark a meal cooked, and put it back, saying when any of it
 * couldn't be done. Meals before today change in `past`, where they were
 * loaded. Focus moves on as meals change, so `refs` go on the elements it
 * moves between.
 */
export function useWeekActions(
  now: Date,
  start: string,
  past: ReturnType<typeof usePastMeals>,
) {
  const today = toDateKey(now)
  const { removeMeal, setCooked } = useMealPlanApis()
  const planShown = usePlannedMealsScope()
  const [cooking, whileCooking] = useBusy<string>()
  const [removing, whileRemoving] = useBusy<number>()
  const [cookedMeal, setCookedMeal] = useState<Cooked>()
  const [undoing, setUndoing] = useState(false)
  const [actionError, setActionError] = useState<string>()
  const page = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const undoButton = useRef<HTMLButtonElement>(null)

  // After a recipe comes off the plan, focus moves to its meal's More button
  // while the meal has another not cooked, then to the next meal's, or to
  // the page heading when none are left. It's given the meal a recipe came
  // off, and where its More button was in the week.
  const focusAfterRemoval = useFocusAfterRender<RemovedFrom>(
    from => moreButtonAfterRemoval(page.current, from) ?? heading.current,
  )

  // Where focus goes once a meal is marked cooked, or put back on the plan:
  // Undo, or the meal's More button. A meal marked cooked has no More menu,
  // so focus moves to Undo. Put back, it returns to the meal's More button.
  const focusAfterCook = useFocusAfterRender<'undo' | { key: string }>(
    target => {
      const button =
        target === 'undo'
          ? undoButton.current
          : moreButtonOf(page.current, target.key)
      return button ?? heading.current
    },
  )

  // Meals before today aren't on the plan loaded from today on, so they
  // change where they were loaded; today's change on the plan, so every
  // page shows them as they are
  const isPast = (time: MealTime) => time.date < today

  const remove: RemoveMeal = meal => {
    const key = mealKey(meal)
    const index = moreButtonIndex(page.current, key)
    setActionError(undefined)
    void whileRemoving(meal.id, async () => {
      try {
        await (isPast(meal) ? past.removeMeals([meal.id]) : removeMeal(meal.id))
        focusAfterRemoval({ key, index })
      } catch (error) {
        setActionError(
          errorMessage(error, 'That meal couldn’t be removed. Try again.'),
        )
      }
    })
  }

  // Every dish of the meal not cooked yet is cooked together, on the day it
  // was planned when that's passed
  const cook: CookMeal = group => {
    const key = mealKey(group)
    const ids = group.meals.map(meal => meal.id)
    const before = isPast(group)
    setActionError(undefined)
    void whileCooking(key, async () => {
      try {
        await (before ? past.setCooked(ids, true) : setCooked(ids, true))
        setCookedMeal({
          ids,
          key,
          message: `Marked ${mealName(group, now)} cooked.`,
          week: start,
          past: before,
          scope: before ? past.scope : planShown,
        })
        focusAfterCook('undo')
      } catch (error) {
        setActionError(
          errorMessage(
            error,
            'That meal couldn’t be marked cooked. Try again.',
          ),
        )
      }
    })
  }

  // Puts a meal marked cooked back on the plan
  const putBack = async (cooked: Cooked) => {
    setActionError(undefined)
    setUndoing(true)
    try {
      await (cooked.past
        ? past.setCooked(cooked.ids, false)
        : setCooked(cooked.ids, false))
      setCookedMeal(undefined)
      focusAfterCook({ key: cooked.key })
    } catch (error) {
      setActionError(
        errorMessage(
          error,
          'That meal couldn’t be put back on the plan. Try again.',
        ),
      )
    }
    setUndoing(false)
  }

  const undoCook = () => {
    if (cookedMeal) void putBack(cookedMeal)
  }

  // Only in its week, while its plan shows, as that's the plan it goes back on
  const undoable =
    cookedMeal?.week === start &&
    cookedMeal.scope === (cookedMeal.past ? past.scope : planShown)

  return {
    refs: { page, heading, undoButton },
    cooking,
    removing,
    /** The meal last marked cooked, while it can be put back. */
    cooked: undoable ? cookedMeal : undefined,
    undoing,
    actionError,
    remove,
    cook,
    undoCook,
  }
}
