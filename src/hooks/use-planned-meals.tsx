import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  use,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useRecipes } from './use-recipes'
import {
  deletePlannedMeal,
  fetchMealHistory,
  fetchPlannedMeals,
  patchCookedMeals,
  postPlannedMeals,
} from '@/utils/meal-plan-api'
import {
  compareMealTimes,
  type MealTime,
  toDateKey,
} from '@/utils/meal-schedule'
import type {
  MealAssignment,
  PlannedMeal,
  RecentMeal,
} from '@/schemas/meal-plan-schema'
import type { RecipeSummary } from '@/schemas/recipe-schema'

export type PlannedMealsStatus = 'idle' | 'loading' | 'ready' | 'error'

type PlannedMealsApi = {
  setMeals: Dispatch<SetStateAction<PlannedMeal[]>>
  setHistory: Dispatch<SetStateAction<RecentMeal[]>>
  setStatus: Dispatch<SetStateAction<PlannedMealsStatus>>
  /** Counts changes made here, so a load that overlaps one can be dropped. */
  changes: { count: number }
}

const DataContext = createContext<PlannedMeal[]>([])
const HistoryContext = createContext<RecentMeal[]>([])
const StatusContext = createContext<PlannedMealsStatus>('idle')
const ApiContext = createContext<PlannedMealsApi>({
  setMeals: () => [],
  setHistory: () => [],
  setStatus: () => 'idle',
  changes: { count: 0 },
})

export function PlannedMealsProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [meals, setMeals] = useState<PlannedMeal[]>([])
  const [history, setHistory] = useState<RecentMeal[]>([])
  const [status, setStatus] = useState<PlannedMealsStatus>('idle')
  const [api] = useState<PlannedMealsApi>(() => ({
    setMeals,
    setHistory,
    setStatus,
    changes: { count: 0 },
  }))

  return (
    <DataContext.Provider value={meals}>
      <HistoryContext.Provider value={history}>
        <StatusContext.Provider value={status}>
          <ApiContext.Provider value={api}>{children}</ApiContext.Provider>
        </StatusContext.Provider>
      </HistoryContext.Provider>
    </DataContext.Provider>
  )
}

/**
 * Loads the signed-in user's meals from today on while `enabled`, with what
 * they had in the weeks up to today, and again whenever the tab comes back
 * into view, which also catches a new day.
 */
export function useLoadPlannedMeals(enabled: boolean) {
  const { setMeals, setHistory, setStatus, changes } = use(ApiContext)

  useEffect(() => {
    if (!enabled) {
      // Signed out: don't keep the last user's plan around
      setMeals([])
      setHistory([])
      setStatus('idle')
      return
    }

    let cancelled = false
    const load = (inBackground: boolean) => {
      if (!inBackground) setStatus('loading')
      const changesBefore = changes.count
      const today = toDateKey(new Date())
      // Without history, picking still works, just without favoring variety
      const history = fetchMealHistory(today).catch(() => {})
      Promise.all([fetchPlannedMeals(today), history]).then(
        ([meals, had]) => {
          if (cancelled) return
          if (had) setHistory(had)
          // A meal added or removed meanwhile may be missing from this list,
          // so keep what's shown; the next load catches up
          if (changes.count !== changesBefore) return
          setMeals(meals)
          setStatus('ready')
        },
        () => {
          // A failed refresh keeps the plan already shown
          if (!cancelled && !inBackground) setStatus('error')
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
  }, [enabled, setMeals, setHistory, setStatus, changes])
}

const byTime = (a: PlannedMeal, b: PlannedMeal) =>
  compareMealTimes(a, b) || a.id - b.id

// The meal, cooked on the day `cookedOn`, or not cooked without one
function cookedOnDay(meal: PlannedMeal, cookedOn?: string): PlannedMeal {
  const { id, recipeId, date, slot } = meal
  return cookedOn
    ? { id, recipeId, date, slot, cookedOn }
    : { id, recipeId, date, slot }
}

/**
 * Adds meals to the plan, takes them off and marks them cooked, keeping
 * every page in step.
 */
export function useMealPlanApis() {
  const { setMeals, setHistory, changes } = use(ApiContext)

  const planMeals = async (meals: MealAssignment[]) => {
    const added = await postPlannedMeals(meals)
    changes.count++
    setMeals(current => {
      const known = new Set(current.map(meal => meal.id))
      return [
        ...current,
        ...added.filter(meal => !known.has(meal.id)),
      ].toSorted(byTime)
    })
    return added
  }

  const removeMeal = async (id: number) => {
    await deletePlannedMeal(id)
    changes.count++
    setMeals(current => current.filter(meal => meal.id !== id))
  }

  /**
   * Marks meals cooked today, which takes them off the plan and counts them
   * as had, or puts them back on the plan.
   */
  const setCooked = async (ids: number[], cooked: boolean) => {
    const today = toDateKey(new Date())
    await patchCookedMeals(ids, cooked, today)
    changes.count++
    const marked = new Set(ids)
    setMeals(current =>
      current.map(meal =>
        marked.has(meal.id)
          ? cookedOnDay(meal, cooked ? today : undefined)
          : meal,
      ),
    )
    // What they've had changed, so picking catches up. Without it, the
    // next load does.
    fetchMealHistory(today).then(setHistory, () => {})
  }

  return { planMeals, removeMeal, setCooked }
}

/**
 * What the user had in the weeks before today, by recipe: the day they last
 * had it and how often.
 */
export function useMealHistory() {
  const history = use(HistoryContext)
  return useMemo(
    () => new Map(history.map(meal => [meal.recipeId, meal])),
    [history],
  )
}

/** Whether the meal plan has loaded yet. */
export function usePlannedMealsStatus() {
  return use(StatusContext)
}

export type UpcomingMeal = PlannedMeal & { recipe: RecipeSummary }

/**
 * The planned meals with their recipes, in the order they're eaten. Meals
 * cooked already are off the plan, and meals whose recipe has since been
 * deleted drop out.
 */
export function useUpcomingMeals(): UpcomingMeal[] {
  const meals = use(DataContext)
  const recipes = useRecipes()

  return useMemo(() => {
    const byId = new Map(recipes.map(recipe => [recipe.id, recipe]))
    return meals.flatMap(meal => {
      const recipe = byId.get(meal.recipeId)
      return recipe && !meal.cookedOn ? [{ ...meal, recipe }] : []
    })
  }, [meals, recipes])
}

/**
 * Every meal loaded, from today on, with its recipe, cooked ones too, in
 * the order they're eaten. Meals whose recipe has since been deleted drop
 * out.
 */
export function useMealsFromToday(): UpcomingMeal[] {
  const meals = use(DataContext)
  const recipes = useRecipes()

  return useMemo(() => {
    const byId = new Map(recipes.map(recipe => [recipe.id, recipe]))
    return meals.flatMap(meal => {
      const recipe = byId.get(meal.recipeId)
      return recipe ? [{ ...meal, recipe }] : []
    })
  }, [meals, recipes])
}

/**
 * When meals are planned from today on, counting ones cooked already, so new
 * meals don't land on a meal that's been had. Meals whose recipe has since
 * been deleted drop out.
 */
export function useMealTimesTaken(): readonly MealTime[] {
  const meals = use(DataContext)
  const recipes = useRecipes()

  return useMemo(() => {
    const known = new Set(recipes.map(recipe => recipe.id))
    return meals.filter(meal => known.has(meal.recipeId))
  }, [meals, recipes])
}
