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
}

const DataContext = createContext<PlannedMeal[]>([])
const StatusContext = createContext<PlannedMealsStatus>('idle')
const ApiContext = createContext<PlannedMealsApi>({
  setMeals: () => [],
  setStatus: () => 'idle',
})

export function PlannedMealsProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [meals, setMeals] = useState<PlannedMeal[]>([])
  const [status, setStatus] = useState<PlannedMealsStatus>('idle')
  const [api] = useState<PlannedMealsApi>(() => ({ setMeals, setStatus }))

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
  const { setMeals, setStatus } = use(ApiContext)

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
      fetchPlannedMeals(toDateKey(new Date())).then(
        meals => {
          if (cancelled) return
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
  }, [enabled, setMeals, setStatus])
}

const byTime = (a: PlannedMeal, b: PlannedMeal) =>
  compareMealTimes(a, b) || a.id - b.id

/** Adds meals to the plan and takes them off, keeping every page in step. */
export function useMealPlanApis() {
  const { setMeals } = use(ApiContext)

  const planMeals = async (meals: MealAssignment[]) => {
    const added = await postPlannedMeals(meals)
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
