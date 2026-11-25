import { use, useEffect, useMemo } from 'react'
import { forgetPlanScope, notePlanScope, usePlanToLoad } from './plan-scope'
import {
  MealHistoryContext,
  PlannedMealsApiContext,
  PlannedMealsContext,
  PlannedMealsScopeContext,
  PlannedMealsStatusContext,
} from './planned-meals-context'
import { useRecipes } from './use-recipes'
import {
  deletePlannedMeal,
  fetchMealHistory,
  fetchPlannedMeals,
  patchCookedMeals,
  patchMainDish,
  patchPlannedMeal,
  postPlannedMeals,
} from '@/utils/meal-plan-api'
import { toDateKey } from '@/utils/meal-schedule'
import {
  cookedOnDay,
  withMainDish,
  withMealPlaced,
  withMealsAdded,
  withRecipes,
} from '@/utils/planned-meals'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { MealMove, MealToPlan } from '@/schemas/meal-plan-schema'
import type { PlannedMeal } from '@/schemas/types'
import type { MealTime, UpcomingMeal } from '@/utils/types'

/**
 * Loads the meals from today on while `enabled`, with what was had in the
 * weeks up to today, from the plan chosen on this device: the household's
 * or the person's own. Loads again when another is chosen, when they join
 * or leave a household, and whenever the tab comes back into view, which
 * also catches a new day.
 */
export function useLoadPlannedMeals(enabled: boolean) {
  const { setMeals, setHistory, setStatus, setScope, changes } = use(
    PlannedMealsApiContext,
  )
  const { scope, householdChanges } = usePlanToLoad()

  useEffect(() => {
    if (!enabled) {
      // Signed out: don't keep the last user's plan around
      setMeals([])
      setHistory([])
      setStatus('idle')
      setScope(undefined)
      forgetPlanScope()
      return
    }

    let cancelled = false
    const load = (inBackground: boolean) => {
      if (!inBackground) setStatus('loading')
      const changesBefore = changes.count
      const today = toDateKey(new Date())
      // Without history, picking still works, just without favoring variety
      const history = fetchMealHistory(scope, today).catch(() => {})
      Promise.all([fetchPlannedMeals(scope, today), history]).then(
        ([plan, had]) => {
          if (cancelled) return
          notePlanScope(scope, plan.scope)
          if (had) setHistory(had)
          // A meal added or removed meanwhile may be missing from this list,
          // so keep what's shown; the next load catches up. Another plan,
          // just chosen, shows as it is.
          if (inBackground && changes.count !== changesBefore) return
          setMeals(plan.meals)
          setScope(plan.scope)
          setStatus('ready')
        },
        () => {
          // A failed refresh keeps the plan already shown. Another plan,
          // just chosen, failing leaves none, so the last one doesn't pass
          // for it.
          if (cancelled || inBackground) return
          setMeals([])
          setHistory([])
          setScope(undefined)
          setStatus('error')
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
  }, [
    enabled,
    scope,
    householdChanges,
    setMeals,
    setHistory,
    setStatus,
    setScope,
    changes,
  ])
}

/**
 * The plan the meals loaded are from, which changes take effect on, once
 * they've loaded: the household's, or the person's own.
 */
export function usePlannedMealsScope() {
  return use(PlannedMealsScopeContext)
}

/**
 * Adds meals to the plan whose meals are shown, moves them, takes them off
 * and marks them cooked, keeping every page in step.
 */
export function useMealPlanApis() {
  const { setMeals, setHistory, changes, shown } = use(PlannedMealsApiContext)
  const chosen = usePlanToLoad().scope
  const shownScope = use(PlannedMealsScopeContext)
  // Before a plan has loaded, as when it failed to, the one chosen
  const scope = shownScope ?? chosen

  /**
   * Adds meals to the plan. `quiet` ones, as a dish just taken off and put
   * back, aren't told of to the household, and can go back as their meal's
   * main dish.
   */
  const planMeals = async (
    meals: MealToPlan[],
    options?: { quiet?: boolean },
  ) => {
    const added = await postPlannedMeals(scope, meals, options)
    changes.count++
    // Another plan shown since has its own meals
    if (shown.scope !== shownScope) return added
    setMeals(current => withMealsAdded(current, added))
    return added
  }

  /**
   * Shows a meal moved on the plan `on` where it is now, among the meals
   * from today on or gone from them, while that plan shows: as one moved
   * from a day before today onto the plan, or back.
   */
  const placeMeal = (meal: PlannedMeal, on: PlanScopeName | undefined) => {
    changes.count++
    if (on !== shown.scope) return
    const fromToday = { from: toDateKey(new Date()) }
    setMeals(current => withMealPlaced(current, meal, fromToday))
  }

  /** Moves a meal to another meal of the plan. Returns it as moved. */
  const moveMeal = async (id: number, to: MealMove) => {
    const moved = await patchPlannedMeal(scope, id, to)
    placeMeal(moved, scope)
    return moved
  }

  /**
   * Shows the dish `id` as its meal's main dish at `time` on the plan `on`,
   * or none of its dishes marked without one, while that plan shows: as a
   * dish is made main, or goes back once it couldn't be.
   */
  const showMainDish = (
    time: MealTime,
    id: number | undefined,
    on: PlanScopeName | undefined,
  ) => {
    changes.count++
    if (on !== shown.scope) return
    setMeals(current => withMainDish(current, time, id))
  }

  /**
   * Makes a meal not cooked its meal's main dish on the plan `on`, the one
   * changes go to unless a page says which, as a meal's page does.
   */
  const makeMain = async (id: number, on: PlanScopeName = scope) => {
    await patchMainDish(on, id)
    // A load that started before it was saved may not have it
    changes.count++
  }

  const removeMeal = async (id: number) => {
    await deletePlannedMeal(scope, id)
    changes.count++
    setMeals(current => current.filter(meal => meal.id !== id))
  }

  /**
   * Loads what was had again, once it's changed, so picking catches up.
   * Without it, the next load does.
   */
  const refreshHistory = () => {
    fetchMealHistory(scope, toDateKey(new Date())).then(setHistory, () => {})
  }

  /**
   * Marks meals cooked today, which takes them off the plan and counts them
   * as had, or puts them back on the plan.
   */
  const setCooked = async (ids: number[], cooked: boolean) => {
    const today = toDateKey(new Date())
    await patchCookedMeals(scope, ids, cooked, today)
    changes.count++
    const marked = new Set(ids)
    setMeals(current =>
      current.map(meal =>
        marked.has(meal.id)
          ? cookedOnDay(meal, cooked ? today : undefined)
          : meal,
      ),
    )
    refreshHistory()
  }

  return {
    /** The plan its changes go to. */
    scope,
    planMeals,
    moveMeal,
    placeMeal,
    showMainDish,
    makeMain,
    removeMeal,
    setCooked,
    refreshHistory,
  }
}

/**
 * What the user had in the weeks before today, by recipe: the day they last
 * had it and how often.
 */
export function useMealHistory() {
  const history = use(MealHistoryContext)
  return useMemo(
    () => new Map(history.map(meal => [meal.recipeId, meal])),
    [history],
  )
}

/** Whether the meal plan has loaded yet. */
export function usePlannedMealsStatus() {
  return use(PlannedMealsStatusContext)
}

/**
 * The planned meals with their recipes, in the order they're eaten. Meals
 * cooked already are off the plan, and meals whose recipe has since been
 * deleted drop out.
 */
export function useUpcomingMeals(): UpcomingMeal[] {
  const meals = use(PlannedMealsContext)
  const recipes = useRecipes()

  return useMemo(
    () =>
      withRecipes(
        meals.filter(meal => !meal.cookedOn),
        recipes,
      ),
    [meals, recipes],
  )
}

/**
 * Every meal loaded, from today on, with its recipe, cooked ones too, in
 * the order they're eaten. Meals whose recipe has since been deleted drop
 * out.
 */
export function useMealsFromToday(): UpcomingMeal[] {
  const meals = use(PlannedMealsContext)
  const recipes = useRecipes()

  return useMemo(() => withRecipes(meals, recipes), [meals, recipes])
}

/**
 * When meals are planned from today on, counting ones cooked already, so new
 * meals don't land on a meal that's been had. Meals whose recipe has since
 * been deleted drop out.
 */
export function useMealTimesTaken(): readonly MealTime[] {
  const meals = use(PlannedMealsContext)
  const recipes = useRecipes()

  return useMemo(() => {
    const known = new Set(recipes.map(recipe => recipe.id))
    return meals.filter(meal => known.has(meal.recipeId))
  }, [meals, recipes])
}
