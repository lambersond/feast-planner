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
  fetchPlannedMeals,
  postPlannedMeals,
} from '@/utils/meal-plan-api'
import { compareMealTimes, toDateKey } from '@/utils/meal-schedule'
import type { MealAssignment, PlannedMeal } from '@/schemas/meal-plan-schema'
import type { RecipeSummary } from '@/schemas/recipe-schema'

export type PlannedMealsStatus = 'idle' | 'loading' | 'ready' | 'error'

type PlannedMealsApi = {
  setMeals: Dispatch<SetStateAction<PlannedMeal[]>>
  setStatus: Dispatch<SetStateAction<PlannedMealsStatus>>
  /** Counts changes made here, so a load that overlaps one can be dropped. */
  changes: { count: number }
}

const DataContext = createContext<PlannedMeal[]>([])
const StatusContext = createContext<PlannedMealsStatus>('idle')
const ApiContext = createContext<PlannedMealsApi>({
  setMeals: () => [],
  setStatus: () => 'idle',
  changes: { count: 0 },
})

export function PlannedMealsProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [meals, setMeals] = useState<PlannedMeal[]>([])
  const [status, setStatus] = useState<PlannedMealsStatus>('idle')
  const [api] = useState<PlannedMealsApi>(() => ({
    setMeals,
    setStatus,
    changes: { count: 0 },
  }))

  return (
    <DataContext.Provider value={meals}>
      <StatusContext.Provider value={status}>
        <ApiContext.Provider value={api}>{children}</ApiContext.Provider>
      </StatusContext.Provider>
    </DataContext.Provider>
  )
}

/**
 * Loads the signed-in user's meals from today on while `enabled`, and again
 * whenever the tab comes back into view, which also catches a new day.
 */
export function useLoadPlannedMeals(enabled: boolean) {
  const { setMeals, setStatus, changes } = use(ApiContext)

  useEffect(() => {
    if (!enabled) {
      // Signed out: don't keep the last user's plan around
      setMeals([])
      setStatus('idle')
      return
    }

    let cancelled = false
    const load = (inBackground: boolean) => {
      if (!inBackground) setStatus('loading')
      const changesBefore = changes.count
      fetchPlannedMeals(toDateKey(new Date())).then(
        meals => {
          // A meal added or removed meanwhile may be missing from this list,
          // so keep what's shown; the next load catches up
          if (cancelled || changes.count !== changesBefore) return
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
  }, [enabled, setMeals, setStatus, changes])
}

const byTime = (a: PlannedMeal, b: PlannedMeal) =>
  compareMealTimes(a, b) || a.id - b.id

/** Adds meals to the plan and takes them off, keeping every page in step. */
export function useMealPlanApis() {
  const { setMeals, changes } = use(ApiContext)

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

  return { planMeals, removeMeal }
}

/** Whether the meal plan has loaded yet. */
export function usePlannedMealsStatus() {
  return use(StatusContext)
}

export type UpcomingMeal = PlannedMeal & { recipe: RecipeSummary }

/**
 * The planned meals with their recipes, in the order they're eaten. Meals
 * whose recipe has since been deleted drop out.
 */
export function useUpcomingMeals(): UpcomingMeal[] {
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
