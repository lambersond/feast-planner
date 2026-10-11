import type {
  MealAssignment,
  PlannedMeal,
  RecentMeal,
} from '@/schemas/meal-plan-schema'

/** A failed request, with the HTTP status when there was a response. */
export class MealPlanError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'MealPlanError'
  }
}

// Errors the user can act on, such as signing in again, keep the API's words
async function failure(response: Response | void, fallback: string) {
  if (response?.status === 401 || response?.status === 404) {
    const body = await response.json().catch(() => {})
    if (typeof body?.message === 'string') {
      return new MealPlanError(body.message, response.status)
    }
  }
  return new MealPlanError(fallback, response?.status)
}

/** The signed-in user's planned meals from the day `from` on. */
export async function fetchPlannedMeals(from: string): Promise<PlannedMeal[]> {
  const response = await fetch(`/api/meal-plan?from=${from}`, {
    credentials: 'include',
  })

  if (!response.ok) {
    throw new Error(`The meal plan failed to load: ${response.status}`)
  }

  const data = await response.json()
  return data?.meals ?? []
}

/** The recipes the signed-in user had in the weeks up to the day `today`. */
export async function fetchMealHistory(today: string): Promise<RecentMeal[]> {
  const response = await fetch(`/api/meal-plan/history?today=${today}`, {
    credentials: 'include',
  })

  if (!response.ok) {
    throw new Error(`Meal history failed to load: ${response.status}`)
  }

  const data = await response.json()
  return data?.recipes ?? []
}

/** Adds meals to the plan. Returns the ones it added. */
export async function postPlannedMeals(
  meals: MealAssignment[],
): Promise<PlannedMeal[]> {
  const response = await fetch('/api/meal-plan', {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ meals }),
  }).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, 'Your meals couldn’t be added. Try again.')
  }

  const data = await response.json()
  return data?.meals ?? []
}

export async function deletePlannedMeal(id: number) {
  const response = await fetch(`/api/meal-plan/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  }).catch(() => {})

  // Already gone is as good as removed
  if (!response?.ok && response?.status !== 404) {
    throw await failure(response, 'That meal couldn’t be removed. Try again.')
  }
}

/**
 * Marks planned meals cooked on the day `today`, which takes them off the
 * plan, or puts them back on it.
 */
export async function patchCookedMeals(
  ids: number[],
  cooked: boolean,
  today: string,
) {
  const response = await fetch('/api/meal-plan', {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ids, cooked, today }),
  }).catch(() => {})

  if (!response?.ok) {
    throw await failure(
      response,
      cooked
        ? 'That meal couldn’t be marked cooked. Try again.'
        : 'That meal couldn’t be put back on the plan. Try again.',
    )
  }
}
