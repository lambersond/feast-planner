import { useState } from 'react'
import { mealKey } from '../utils/meals'
import { useBusy } from './use-busy'
import { useFocusAfterRender } from './use-focus-after-render'
import { errorMessage } from '@/utils/error-message'
import type { MainDishChoice, MakeMainOptions } from '../types'
import type { MealDish } from '@/utils/types'

const FAILED = 'That dish couldn’t be made the main dish. Try again.'

/**
 * Makes a dish its meal's main dish: the meal shows it first straight away,
 * with focus on it, while it's saved, then shows it so again, as a load of
 * the plan meanwhile may have shown the meal as it was, and `status` says
 * so, for a polite status. When it can't be saved, as offline, the meal
 * shows as it was, and `setError` says why. One dish of a meal at a time:
 * `making` has the meals, by their keys, a dish is being made main of.
 */
export function useMakeMain({ show, save, find, setError }: MakeMainOptions) {
  const [status, setStatus] = useState<string>()
  const [making, whileMaking] = useBusy<string>()
  // Where it shows as the main dish, as its tab on a meal's page, rather
  // than the control that made it main
  const focusAfter = useFocusAfterRender(find)

  /** Makes `choice` the main dish of its meal, whose dishes are `meal`. */
  const makeMain = async (
    choice: MainDishChoice,
    meal: readonly MealDish[],
  ) => {
    const key = mealKey(choice)
    // So the meal it puts back when it fails is the one the server has
    if (making.has(key)) return
    const marked = meal.find(dish => dish.main)?.id
    setError(undefined)
    setStatus(undefined)
    show(choice, choice.id)
    focusAfter(choice.id)
    await whileMaking(key, async () => {
      try {
        await save(choice)
        show(choice, choice.id)
        setStatus(`${choice.title} is now the main dish.`)
      } catch (error) {
        show(choice, marked)
        setError(errorMessage(error, FAILED))
      }
    })
  }

  return { status, making, makeMain }
}
