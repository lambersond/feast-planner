import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { z } from 'zod'
import { useRecipes } from './use-recipes'
import type { RecipeSummary } from '@/schemas/recipe-schema'

export const MAX_MEALS = 21

const storedPlanSchema = z.object({
  count: z.number().int().min(1).max(MAX_MEALS),
  tags: z.array(z.string()),
  match: z.enum(['any', 'all']),
  mealIds: z.array(z.number().int()),
})

export type MealPlan = z.infer<typeof storedPlanSchema>

const NEW_PLAN: MealPlan = { count: 5, tags: [], match: 'any', mealIds: [] }

function storageKey(userId?: number) {
  return `feast-picker:meal-plan:${userId ?? 'guest'}`
}

// Storage can be unavailable (private browsing, blocked site data) or hold
// something stale, so both fall back quietly
function readPlan(key: string): MealPlan {
  try {
    const parsed = storedPlanSchema.safeParse(
      JSON.parse(localStorage.getItem(key) ?? '{}'),
    )
    return parsed.success ? parsed.data : NEW_PLAN
  } catch {
    return NEW_PLAN
  }
}

function writePlan(key: string, plan: MealPlan) {
  try {
    localStorage.setItem(key, JSON.stringify(plan))
  } catch {
    // keep the plan for this visit only
  }
}

/**
 * The meals picked for the week and the choices used to pick them. Saved in
 * this browser, so the plan is still there after viewing a recipe.
 */
export function useMealPlan() {
  const { data: session } = useSession()
  const key = storageKey(session?.user?.id)
  const recipes = useRecipes()
  const [saved, setSaved] = useState(() => ({ key, plan: readPlan(key) }))

  // Someone else signed in: switch to their plan instead of overwriting it
  if (saved.key !== key) setSaved({ key, plan: readPlan(key) })

  useEffect(() => {
    writePlan(saved.key, saved.plan)
  }, [saved])

  const { plan } = saved

  // Recipes deleted since the plan was made drop out
  const meals = plan.mealIds
    .map(id => recipes.find(recipe => recipe.id === id))
    .filter(recipe => recipe !== undefined)

  const update = (changes: Partial<MealPlan>) => {
    setSaved(current => ({ ...current, plan: { ...current.plan, ...changes } }))
  }

  const setMeals = (next: RecipeSummary[]) => {
    update({ mealIds: next.map(meal => meal.id) })
  }

  return { plan, meals, update, setMeals }
}
