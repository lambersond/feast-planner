import { useEffect, useMemo, useState } from 'react'
import { notePlanScope, usePlanToLoad } from '@/hooks/plan-scope'
import { useMealPlanApis } from '@/hooks/use-planned-meals'
import { useRecipes } from '@/hooks/use-recipes'
import {
  deletePlannedMeal,
  fetchPlannedMeals,
  patchCookedMeals,
  patchMainDish,
  patchPlannedMeal,
  postPlannedMeals,
} from '@/utils/meal-plan-api'
import { addDays, groupByDay, toDateKey } from '@/utils/meal-schedule'
import {
  cookedOnDay,
  isHeld,
  withMainDish,
  withMealPlaced,
  withMealsAdded,
  withRecipes,
} from '@/utils/planned-meals'
import type { PastDays, PastMealsStatus } from '../types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { MealMove, MealToPlan } from '@/schemas/meal-plan-schema'
import type { PlannedMeal } from '@/schemas/types'
import type { MealTime, UpcomingMeal } from '@/utils/types'

type Loaded = {
  /** The days and plan asked for, and the household changes counted then. */
  key: string
  meals?: PlannedMeal[]
  /** The plan they're from, which changes to them go to. */
  scope?: PlanScopeName
}

// The day a meal counts as cooked when it's marked cooked on `today`, as
// the server has it: its own day once that's passed, otherwise today
const cookedDay = (date: string, today: string) => (date < today ? date : today)

function statusOf(
  key: string | undefined,
  loaded: Loaded | undefined,
): PastMealsStatus {
  if (key === undefined) return 'none'
  if (loaded?.key !== key) return 'loading'
  return loaded.meals ? 'ready' : 'error'
}

/**
 * The plan's meals of the days before today from `days.from` to `days.to`,
 * cooked or not, which the plan loaded from today on doesn't hold, from the
 * plan chosen on this device; nothing without days. Loads again when
 * another plan is chosen, when the person joins or leaves a household, and
 * whenever the tab comes back into view. Marking them cooked, moving them or
 * taking them off the plan changes them here straight away, as does a meal
 * moved onto these days from the plan from today on.
 */
export function usePastMeals(days?: PastDays) {
  const { scope, householdChanges } = usePlanToLoad()
  const { refreshHistory } = useMealPlanApis()
  const [loaded, setLoaded] = useState<Loaded>()
  // Counts changes made here, so a load that overlaps one can be dropped
  const [changes] = useState({ count: 0 })
  const key = days && `${days.from} ${days.to} ${scope} ${householdChanges}`

  useEffect(() => {
    if (key === undefined) return
    let cancelled = false
    const [from, to] = key.split(' ')
    const load = (inBackground: boolean) => {
      const changesBefore = changes.count
      fetchPlannedMeals(scope, from, to).then(
        ({ meals, scope: used }) => {
          if (cancelled) return
          notePlanScope(scope, used)
          // A meal changed meanwhile may be out of date in this list, so
          // keep what's shown; the next load catches up. With nothing of
          // these days shown to keep, as when Undo was pressed while they
          // loaded, they show and load again at once.
          const changed = changes.count !== changesBefore
          if (inBackground && changed) return
          setLoaded({ key, meals, scope: used })
          if (changed) load(true)
        },
        () => {
          // A failed refresh keeps what's shown
          if (!cancelled && !inBackground) setLoaded({ key })
        },
      )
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
  }, [key, scope, changes])

  const shown = loaded?.key === key ? loaded : undefined
  // Changes go to the plan the meals are from
  const planOf = shown?.scope ?? scope

  // Changes the meals held, while they're still the ones shown
  const change = (update: (meals: PlannedMeal[]) => PlannedMeal[]) => {
    changes.count++
    setLoaded(current =>
      current && current.key === key && current.meals
        ? { ...current, meals: update(current.meals) }
        : current,
    )
  }

  /**
   * Marks meals cooked, which counts each as cooked on the day it was
   * planned, or puts them back on the plan.
   */
  const setCooked = async (ids: number[], cooked: boolean) => {
    const today = toDateKey(new Date())
    await patchCookedMeals(planOf, ids, cooked, today)
    const marked = new Set(ids)
    const cookedOn = (date: string) =>
      cooked ? cookedDay(date, today) : undefined
    change(meals =>
      meals.map(meal =>
        marked.has(meal.id) ? cookedOnDay(meal, cookedOn(meal.date)) : meal,
      ),
    )
  }

  /**
   * Takes meals off the plan. Any that couldn't be stay, and the first
   * failure is thrown once the rest are gone.
   */
  const removeMeals = async (ids: number[]) => {
    const results = await Promise.allSettled(
      ids.map(id => deletePlannedMeal(planOf, id)),
    )
    const gone = new Set(
      ids.filter((_, index) => results[index].status === 'fulfilled'),
    )
    change(meals => meals.filter(meal => !gone.has(meal.id)))
    // A meal of a day gone counts as had until it's off the plan
    if (gone.size > 0) refreshHistory()
    const failed = results.find(result => result.status === 'rejected')
    if (failed) throw failed.reason
  }

  /**
   * Shows a meal moved on the plan `on` where it is now, among these days
   * or gone from them, while they show that plan's meals: as one moved
   * back onto them from the plan from today on, when a move is undone.
   */
  const placeMeal = (meal: PlannedMeal, on: PlanScopeName | undefined) => {
    if (!days || on !== planOf) return
    change(meals => withMealPlaced(meals, meal, days))
    // A meal of a day gone counts as had while it's planned for it
    if (isHeld(meal.date, days)) refreshHistory()
  }

  /**
   * Moves a meal of these days to another meal, which is off them unless
   * it's of these days too. Returns it as moved.
   */
  const moveMeal = async (id: number, to: MealMove) => {
    const moved = await patchPlannedMeal(planOf, id, to)
    if (days) change(meals => withMealPlaced(meals, moved, days))
    refreshHistory()
    return moved
  }

  /**
   * Shows the dish `id` as its meal's main dish at `time`, or none of its
   * dishes marked without one, while these days show: as a dish is made
   * main, or goes back once it couldn't be.
   */
  const showMainDish = (time: MealTime, id: number | undefined) => {
    change(meals => withMainDish(meals, time, id))
  }

  /** Makes a meal of these days not cooked its meal's main dish. */
  const makeMain = async (id: number) => {
    await patchMainDish(planOf, id)
    // A load that started before it was saved may not have it
    changes.count++
  }

  /**
   * Puts a meal just taken off these days back, without telling the
   * household of it again, as its meal's main dish when it was. Returns it
   * as it's back, unless it was already.
   */
  const restoreMeal = async (meal: MealToPlan) => {
    const added = await postPlannedMeals(planOf, [meal], { quiet: true })
    const restored = added.at(0)
    if (restored) change(meals => withMealsAdded(meals, [restored]))
    refreshHistory()
    return restored
  }

  return {
    status: statusOf(key, loaded),
    meals: shown?.meals ?? [],
    /** The plan they're from, once they've loaded. */
    scope: shown?.scope,
    setCooked,
    removeMeals,
    moveMeal,
    placeMeal,
    showMainDish,
    makeMain,
    restoreMeal,
  }
}

// How many days before today the meal plan asks about
const DAYS_TO_ASK = 3

/**
 * The meals of the three days before `today` on the plan chosen that
 * nobody marked cooked, to ask whether they were: each meal with its
 * recipes, the latest first. Meals whose recipe has since been deleted drop
 * out. With what marks them cooked or takes them off the plan.
 */
export function useMealsToMark(today: string) {
  const from = addDays(today, -DAYS_TO_ASK)
  const to = addDays(today, -1)
  const past = usePastMeals({ from, to })
  const recipes = useRecipes()
  const { meals } = past

  const groups = useMemo(() => {
    const toMark = withRecipes(meals, recipes).filter(
      meal => meal.date >= from && meal.date <= to && !meal.cookedOn,
    )
    return groupByDay<UpcomingMeal>(toMark)
      .flatMap(day => day.slots)
      .toReversed()
  }, [meals, recipes, from, to])

  return { ...past, groups }
}
