import { useSyncExternalStore } from 'react'
import { useSession } from 'next-auth/react'
import { z } from 'zod'
import { useNow } from './use-now'
import { useUpcomingMeals } from './use-planned-meals'
import { useRecipes } from './use-recipes'
import { MAX_MEALS } from '@/constants'
import {
  dateKeySchema,
  mealAssignmentSchema,
  mealSlotSchema,
} from '@/schemas/meal-plan-schema'
import {
  dayFrom,
  type MealTime,
  openMealTimes,
  toDateKey,
} from '@/utils/meal-schedule'
import { pickMeals, swapMeal } from '@/utils/pick-meals'
import type { RecipeSummary } from '@/schemas/recipe-schema'

// Each setting falls back on its own, so a plan saved by an older version
// keeps what it still can
const storedPlanSchema = z.object({
  count: z.number().int().min(1).max(MAX_MEALS).catch(7),
  tags: z.array(z.string()).catch([]),
  match: z.enum(['any', 'all']).catch('any'),
  exclude: z.array(z.string()).catch([]),
  slots: z.array(mealSlotSchema).min(1).catch(['dinner']),
  start: dateKeySchema.optional(),
  picks: z.array(mealAssignmentSchema).catch([]),
})

export type MealPlan = z.infer<typeof storedPlanSchema>

/** How the planner picks meals, and which meals of which days it fills. */
export type MealPlanSettings = Omit<MealPlan, 'picks'>

/** A picked recipe and when to have it. */
export type PickedMeal = MealTime & { recipe: RecipeSummary }

const NEW_PLAN = storedPlanSchema.parse({})

const KEY_PREFIX = 'feast-picker:meal-plan:'

function storageKey(userId?: number) {
  return `${KEY_PREFIX}${userId ?? 'guest'}`
}

// Meals picked on an earlier day, and not planned then, move to days still to
// come
function freshen(plan: MealPlan, now: Date, taken: MealTime[]): MealPlan {
  const today = toDateKey(now)
  if (!plan.picks.some(pick => pick.date < today)) return plan

  const times = openMealTimes(plan.picks.length, {
    start: dayFrom(plan.start, today),
    slots: plan.slots,
    taken,
    now,
  })
  return {
    ...plan,
    picks: plan.picks.map((pick, index) => ({ ...pick, ...times[index] })),
  }
}

// Storage can be unavailable (private browsing, blocked site data) or hold
// something stale, so both fall back quietly
function readPlan(key: string): MealPlan {
  try {
    const parsed = storedPlanSchema.safeParse(
      JSON.parse(localStorage.getItem(key) ?? '{}'),
    )
    if (parsed.success) return parsed.data
  } catch {
    // start a new plan
  }
  return NEW_PLAN
}

function writePlan(key: string, plan: MealPlan) {
  try {
    localStorage.setItem(key, JSON.stringify(plan))
  } catch {
    // keep the plan for this visit only
  }
}

// The plans live in storage, and are written as soon as they change, so a
// change made as the planner closes isn't lost. Each is read once while in
// use, so every render sees the same object.
const plans = new Map<string, MealPlan>()
const listeners = new Set<VoidFunction>()

function subscribe(listener: VoidFunction) {
  // Another tab changed a plan
  const onStorage = (event: StorageEvent) => {
    if (!event.key?.startsWith(KEY_PREFIX)) return
    plans.delete(event.key)
    listener()
  }
  listeners.add(listener)
  globalThis.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    globalThis.removeEventListener('storage', onStorage)
    // Read afresh the next time the planner opens
    if (listeners.size === 0) plans.clear()
  }
}

function getPlan(key: string) {
  let plan = plans.get(key)
  if (!plan) {
    plan = readPlan(key)
    plans.set(key, plan)
  }
  return plan
}

function setPlan(key: string, plan: MealPlan) {
  plans.set(key, plan)
  writePlan(key, plan)
  for (const listener of listeners) listener()
}

const serverPlan = () => NEW_PLAN

/**
 * The meals picked in the planner, when to have each, and the settings used
 * to pick them. Saved in this browser until they're added to the plan, so
 * they're still there after viewing a recipe.
 */
export function useMealPlan() {
  const { data: session } = useSession()
  const key = storageKey(session?.user?.id)
  const recipes = useRecipes()
  const upcoming = useUpcomingMeals()
  const now = useNow()
  // Each person has their own plan, so signing in as someone else switches
  const stored = useSyncExternalStore(subscribe, () => getPlan(key), serverPlan)
  const plan = freshen(stored, now, upcoming)
  const today = toDateKey(now)
  const start = dayFrom(plan.start, today)

  // Recipes deleted since they were picked drop out
  const byId = new Map(recipes.map(recipe => [recipe.id, recipe]))
  const picks: PickedMeal[] = plan.picks.flatMap(({ recipeId, date, slot }) => {
    const recipe = byId.get(recipeId)
    return recipe ? [{ recipe, date, slot }] : []
  })

  const save = (changes: Partial<MealPlan>) => {
    setPlan(key, { ...getPlan(key), ...changes })
  }

  const savePicks = (
    next: PickedMeal[],
    changes: Partial<MealPlanSettings> = {},
  ) => {
    save({
      ...changes,
      picks: next.map(({ recipe, date, slot }) => ({
        recipeId: recipe.id,
        date,
        slot,
      })),
    })
  }

  // The first open meals of the chosen kinds, skipping ones already planned
  const schedule = (
    meals: RecipeSummary[],
    settings: Pick<MealPlan, 'start' | 'slots'>,
  ): PickedMeal[] => {
    const times = openMealTimes(meals.length, {
      start: dayFrom(settings.start, today),
      slots: settings.slots,
      taken: upcoming,
      now,
    })
    return meals.map((recipe, index) => ({ recipe, ...times[index] }))
  }

  /**
   * Changes the settings. Choosing other meals of the day or another first
   * day moves the picked meals to match.
   */
  const update = (changes: Partial<MealPlanSettings>) => {
    if (picks.length > 0 && ('slots' in changes || 'start' in changes)) {
      const meals = picks.map(pick => pick.recipe)
      savePicks(schedule(meals, { ...plan, ...changes }), changes)
    } else {
      save(changes)
    }
  }

  /** Picks meals at random from `candidates` and schedules them. */
  const pick = (candidates: RecipeSummary[]) => {
    savePicks(schedule(pickMeals(candidates, plan.count), plan))
  }

  /** Swaps one picked meal for another candidate, keeping when it's for. */
  const swap = (index: number, candidates: RecipeSummary[]) => {
    const meals = swapMeal(
      picks.map(meal => meal.recipe),
      index,
      candidates,
    )
    savePicks(picks.map((meal, at) => ({ ...meal, recipe: meals[at] })))
  }

  const remove = (index: number) => {
    savePicks(picks.toSpliced(index, 1))
  }

  /** Moves one picked meal to another day or meal of the day. */
  const move = (index: number, time: Partial<MealTime>) => {
    savePicks(picks.with(index, { ...picks[index], ...time }))
  }

  const clear = () => {
    save({ picks: [] })
  }

  return { plan, start, picks, update, pick, swap, remove, move, clear }
}
