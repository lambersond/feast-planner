import { useRef, useState } from 'react'
import { useAutoClear } from '../hooks/use-auto-clear'
import { useBusy } from '../hooks/use-busy'
import { useFocusAfterRender } from '../hooks/use-focus-after-render'
import { useMakeMain } from '../hooks/use-make-main'
import {
  dishLinkOf,
  moreButtonAfterRemoval,
  moreButtonIndex,
  moreButtonOf,
} from '../utils/meal-buttons'
import { mealKey } from '../utils/meals'
import { movedMessage, removedMessage } from './utils'
import { useMealPlanApis } from '@/hooks/use-planned-meals'
import { errorMessage } from '@/utils/error-message'
import { showsAsMain } from '@/utils/main-dish'
import { saysWhy } from '@/utils/meal-plan-api'
import { mealName, toDateKey } from '@/utils/meal-schedule'
import type { usePastMeals } from '../hooks/use-past-meals'
import type { CookMeal, RemovedFrom, RemoveMeal } from '../types'
import type { DishAction, Done, FocusTarget } from './types'
import type { MealMove, MealToPlan } from '@/schemas/meal-plan-schema'
import type { MealTime, UpcomingMeal } from '@/utils/types'

// What to say when Undo can't put back what was done
const UNDO_FAILED: Record<Done['kind'], string> = {
  cook: 'That meal couldn’t be put back on the plan. Try again.',
  move: 'That dish couldn’t be moved back. Try again.',
  remove: 'That dish couldn’t be put back on the plan. Try again.',
}

/**
 * What the week's buttons and menus do for the week starting `start`: take
 * a dish off the plan, move one, make one its meal's main dish, mark a meal
 * cooked, and put what was last done back, main dish and all, saying when
 * any of it couldn't be done. Meals before today change in `past`, where
 * they were loaded. Focus moves on as meals change, so `refs` go on the
 * elements it moves between.
 */
export function useWeekActions(
  now: Date,
  start: string,
  past: ReturnType<typeof usePastMeals>,
) {
  const today = toDateKey(now)
  // The plan from today on that changes go to, which is the one chosen
  // when it couldn't be loaded
  const {
    scope: planChanged,
    removeMeal,
    setCooked,
    moveMeal,
    placeMeal,
    planMeals,
    showMainDish,
    makeMain,
  } = useMealPlanApis()
  const [cooking, whileCooking] = useBusy<string>()
  const [removing, whileRemoving] = useBusy<number>()
  const [done, setDoneShown] = useState<Done>()
  // What was last done as soon as it's done, so an Undo that finishes once
  // something newer is done leaves that be
  const lastDone = useRef<Done>(undefined)
  const setDone = (next: Done | undefined) => {
    lastDone.current = next
    setDoneShown(next)
  }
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

  // Where focus goes once something's done, or put back: Undo, as a meal
  // marked cooked has no More menu, or once it's put back, the meal's More
  // button or the dish, where it is, or the page heading when it's out of
  // sight
  const focusAfter = useFocusAfterRender<FocusTarget>(target => {
    if (target === 'undo') return undoButton.current ?? heading.current
    const found =
      'meal' in target
        ? moreButtonOf(page.current, target.meal)
        : dishLinkOf(page.current, target.dish)
    return found ?? heading.current
  })

  // Meals before today aren't on the plan loaded from today on, so they
  // change where they were loaded; today's change on the plan, so every
  // page shows them as they are
  const isPast = (time: MealTime) => time.date < today
  const planOf = (time: MealTime) => (isPast(time) ? past.scope : planChanged)

  // A dish made main shows first at once where it was loaded, and goes back
  // there when it can't be made main
  const mainDish = useMakeMain({
    show: (time, id) =>
      isPast(time)
        ? past.showMainDish(time, id)
        : showMainDish(time, id, planChanged),
    save: dish => (isPast(dish) ? past.makeMain(dish.id) : makeMain(dish.id)),
    find: id => dishLinkOf(page.current, id),
    setError: setActionError,
  })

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
        setDone({
          kind: 'cook',
          ids,
          key,
          message: `Marked ${mealName(group, now)} cooked.`,
          week: start,
          past: before,
          scope: planOf(group),
        })
        focusAfter('undo')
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

  // A dish moves where it is, the days before today or the plan from today
  // on, and the other follows it, as when a missed dish moves onto the plan
  // or back
  const moveFrom = async (id: number, at: MealTime, to: MealMove) => {
    if (isPast(at)) {
      placeMeal(await past.moveMeal(id, to), past.scope)
    } else {
      past.placeMeal(await moveMeal(id, to), planChanged)
    }
  }

  /** Moves a dish to another meal, failing as the plan does, for the dialog to say. */
  const moveDish = (dish: UpcomingMeal, to: MealTime) => {
    setActionError(undefined)
    return whileRemoving(dish.id, () => moveFrom(dish.id, dish, to))
  }

  /**
   * Says a dish of `meal` moved, with Undo, once its dialog closes. It goes
   * as a side, so Undo puts back that it was the main dish, if it was.
   */
  const movedDish = (
    dish: UpcomingMeal,
    meal: UpcomingMeal[],
    to: MealTime,
  ) => {
    setDone({
      kind: 'move',
      id: dish.id,
      from: { date: dish.date, slot: dish.slot },
      to,
      main: showsAsMain(dish, meal),
      message: movedMessage(dish.recipe.title, to, now),
      week: start,
      past: isPast(dish),
      scope: planOf(dish),
    })
    focusAfter('undo')
  }

  /**
   * Takes a dish off the plan from its own menu, saying so, with Undo, which
   * puts it back as the main dish when it was.
   */
  const removeDish: DishAction = (dish, meal) => {
    const before = isPast(dish)
    const { recipeId, date, slot } = dish
    const back: MealToPlan = showsAsMain(dish, meal)
      ? { recipeId, date, slot, main: true }
      : { recipeId, date, slot }
    setActionError(undefined)
    void whileRemoving(dish.id, async () => {
      try {
        await (before ? past.removeMeals([dish.id]) : removeMeal(dish.id))
        setDone({
          kind: 'remove',
          meal: back,
          message: removedMessage(dish.recipe.title, dish, now),
          week: start,
          past: before,
          scope: planOf(dish),
        })
        focusAfter('undo')
      } catch (error) {
        setActionError(
          errorMessage(error, 'That meal couldn’t be removed. Try again.'),
        )
      }
    })
  }

  /** Makes a dish its meal's main dish, from its own menu. */
  const makeMainDish: DishAction = (dish, meal) => {
    void mainDish.makeMain({ ...dish, title: dish.recipe.title }, meal)
  }

  // Puts a dish taken off back on its meal, where it was loaded, telling the
  // household nothing. It's as it's back, unless it was already.
  const restoreDish = async (meal: MealToPlan, before: boolean) => {
    if (before) return past.restoreMeal(meal)
    const added = await planMeals([meal], { quiet: true })
    return added.at(0)
  }

  // Puts back what was done, saying where focus goes then: a meal marked
  // cooked back on the plan, a dish moved back where it was, a day gone
  // too, or one taken off back on its meal, which the household isn't told
  // of again
  const putBack = async (last: Done): Promise<FocusTarget> => {
    switch (last.kind) {
      case 'cook': {
        await (last.past
          ? past.setCooked(last.ids, false)
          : setCooked(last.ids, false))
        return { meal: last.key }
      }
      case 'move': {
        await whileRemoving(last.id, () =>
          moveFrom(last.id, last.to, { ...last.from, main: last.main }),
        )
        return { dish: last.id }
      }
      case 'remove': {
        const restored = await restoreDish(last.meal, last.past)
        return { dish: restored?.id }
      }
    }
  }

  const undo = async (last: Done) => {
    setActionError(undefined)
    setUndoing(true)
    try {
      const target = await putBack(last)
      if (lastDone.current === last) {
        setDone(undefined)
        focusAfter(target)
      }
    } catch (error) {
      setActionError(saysWhy(error) ? error.message : UNDO_FAILED[last.kind])
    }
    setUndoing(false)
  }

  // A meal marked cooked's message clears on its own, unless something's
  // been done since. Focus on its Undo moves to the page heading first,
  // without scrolling, so it isn't lost with it.
  const clearDone = (cleared: Done) => {
    if (lastDone.current !== cleared) return
    if (document.activeElement === undoButton.current) {
      heading.current?.focus({ preventScroll: true })
    }
    setDone(undefined)
  }

  // The plans it goes back on: a move's, where the dish was and where it is
  // now, as it can cross from the days before today onto the plan
  const plansOf = (last: Done) =>
    last.kind === 'move'
      ? [planOf(last.from), planOf(last.to)]
      : [last.past ? past.scope : planChanged]

  // Only in its week, while its plans show
  const undoable =
    done?.week === start && plansOf(done).every(plan => plan === done.scope)
  // Only a meal marked cooked clears on its own; other messages stay
  const autoClear = useAutoClear(
    done?.kind === 'cook' ? done : undefined,
    undoable,
    clearDone,
  )

  return {
    refs: { page, heading, undoButton },
    cooking,
    removing,
    /** Meals a dish is being made the main dish of, one dish at a time. */
    making: mainDish.making,
    /** What was last done, while it can be put back. */
    done: undoable ? done : undefined,
    undoing,
    actionError,
    remove,
    cook,
    moveDish,
    movedDish,
    removeDish,
    makeMainDish,
    /** What's said once a dish is made main, for a polite status. */
    mainStatus: mainDish.status,
    planOf,
    // Once Undo's pressed, the message stays, even when it fails, so it
    // can be tried again
    undo: () => {
      if (!done) return
      autoClear.hold()
      void undo(done)
    },
    /** Goes on the message, so its time waits while a pointer's on it. */
    pauseOnPointer: autoClear.pauseOnPointer,
  }
}
