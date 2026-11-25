import { type PlanScopeName, planScopeSchema } from '@/schemas/household-schema'
import type { MealMove, MealToPlan } from '@/schemas/meal-plan-schema'
import type { CookedMeals, PlannedMeal, RecentMeal } from '@/schemas/types'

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

// Errors the user can act on, such as signing in again or choosing another
// meal, keep the API's words
const SAYS_WHY = new Set([401, 404, 409])

/** Whether a failure is in the API's words, which say what to do. */
export const saysWhy = (error: unknown): error is MealPlanError =>
  error instanceof MealPlanError &&
  error.status !== undefined &&
  SAYS_WHY.has(error.status)

async function failure(response: Response | void, fallback: string) {
  if (response && SAYS_WHY.has(response.status)) {
    const body = await response.json().catch(() => {})
    if (typeof body?.message === 'string') {
      return new MealPlanError(body.message, response.status)
    }
  }
  return new MealPlanError(fallback, response?.status)
}

/**
 * The plan a response is from, which is the person's own when the
 * household's was asked for and they're in none. One that doesn't say is
 * from the plan asked for.
 */
export function planScopeOf(
  data: { scope?: unknown } | undefined,
  asked: PlanScopeName,
): PlanScopeName {
  return planScopeSchema.catch(asked).parse(data?.scope)
}

// The body that says which plan a change is to
const planBody = (scope: PlanScopeName, fields: object = {}) =>
  JSON.stringify({ ...fields, scope })

/**
 * The planned meals from the day `from` on, or up to `to`, on the plan
 * `scope` asks for, with the plan they're from.
 */
export async function fetchPlannedMeals(
  scope: PlanScopeName,
  from: string,
  to?: string,
): Promise<{ meals: PlannedMeal[]; scope: PlanScopeName }> {
  const days = to ? `from=${from}&to=${to}` : `from=${from}`
  const response = await fetch(`/api/meal-plan?${days}&scope=${scope}`, {
    credentials: 'include',
  })

  if (!response.ok) {
    throw new Error(`The meal plan failed to load: ${response.status}`)
  }

  const data = await response.json()
  return { meals: data?.meals ?? [], scope: planScopeOf(data, scope) }
}

/** The recipes had on the plan in the weeks up to the day `today`. */
export async function fetchMealHistory(
  scope: PlanScopeName,
  today: string,
): Promise<RecentMeal[]> {
  const response = await fetch(
    `/api/meal-plan/history?today=${today}&scope=${scope}`,
    { credentials: 'include' },
  )

  if (!response.ok) {
    throw new Error(`Meal history failed to load: ${response.status}`)
  }

  const data = await response.json()
  return data?.recipes ?? []
}

/**
 * The plan's meals cooked from the day `since` to `until`, with the plan
 * they're from.
 */
export async function fetchCookedMeals(
  scope: PlanScopeName,
  since: string,
  until: string,
): Promise<CookedMeals & { scope: PlanScopeName }> {
  const response = await fetch(
    `/api/meal-plan/cooked?since=${since}&until=${until}&scope=${scope}`,
    { credentials: 'include' },
  )

  if (!response.ok) {
    throw new Error(`Cooked meals failed to load: ${response.status}`)
  }

  const data = await response.json()
  return {
    meals: data?.meals ?? [],
    earlier: data?.earlier === true,
    scope: planScopeOf(data, scope),
  }
}

/**
 * Adds meals to the plan. Returns the ones it added. `quiet` ones, as a
 * dish just taken off and put back, aren't told of to the household, and
 * can go back as their meal's main dish.
 */
export async function postPlannedMeals(
  scope: PlanScopeName,
  meals: MealToPlan[],
  { quiet = false }: { quiet?: boolean } = {},
): Promise<PlannedMeal[]> {
  const response = await fetch('/api/meal-plan', {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: planBody(scope, quiet ? { meals, quiet } : { meals }),
  }).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, 'Your meals couldn’t be added. Try again.')
  }

  const data = await response.json()
  return data?.meals ?? []
}

// Changes a planned meal that hasn't been cooked, as `change` says,
// returning it as it is then
async function patchMeal(
  scope: PlanScopeName,
  id: number,
  change: object,
  fallback: string,
): Promise<PlannedMeal> {
  const response = await fetch(`/api/meal-plan/${id}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: planBody(scope, change),
  }).catch(() => {})

  if (!response?.ok) throw await failure(response, fallback)

  const data = await response.json()
  return data.meal
}

/**
 * Moves a planned meal that hasn't been cooked to another meal of a day,
 * where it's a side unless `main`, as a main dish moved back is. Returns it
 * as moved.
 */
export const patchPlannedMeal = (
  scope: PlanScopeName,
  id: number,
  { date, slot, main }: MealMove,
) =>
  patchMeal(
    scope,
    id,
    main ? { date, slot, main } : { date, slot },
    'That dish couldn’t be moved. Try again.',
  )

/**
 * Makes a planned meal that hasn't been cooked its meal's main dish.
 * Returns it as it is then.
 */
export const patchMainDish = (scope: PlanScopeName, id: number) =>
  patchMeal(
    scope,
    id,
    { main: true },
    'That dish couldn’t be made the main dish. Try again.',
  )

/** Takes a meal off the plan. */
export async function deletePlannedMeal(scope: PlanScopeName, id: number) {
  const response = await fetch(`/api/meal-plan/${id}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: planBody(scope),
  }).catch(() => {})

  // Already gone is as good as removed
  if (!response?.ok && response?.status !== 404) {
    throw await failure(response, 'That meal couldn’t be removed. Try again.')
  }
}

/**
 * Marks planned meals cooked on the day `today`, or on their own day for
 * ones of days before it, which takes them off the plan, or puts them back
 * on it.
 */
export async function patchCookedMeals(
  scope: PlanScopeName,
  ids: number[],
  cooked: boolean,
  today: string,
) {
  const response = await fetch('/api/meal-plan', {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: planBody(scope, { ids, cooked, today }),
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
