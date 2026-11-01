import { FAILED } from './constants'
import { planScopeOf } from '@/utils/meal-plan-api'
import type { PlanShoppingList } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { ShoppingList } from '@/schemas/types'

// What went wrong, in the API's words when it says
async function failure(response: Response | void, fallback: string) {
  const body = await response?.json().catch(() => {})
  return new Error(typeof body?.message === 'string' ? body.message : fallback)
}

// A change sent as JSON, whose body says which plan's list it's to
const sendTo = (method: 'POST' | 'PATCH' | 'DELETE', body: object) => ({
  method,
  credentials: 'include' as const,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})

/**
 * The shopping list of the plan `scope` asks for, compared with the plan
 * from `from` on, with the plan it's for.
 */
async function fetchShoppingList(
  scope: PlanScopeName,
  from: string,
): Promise<PlanShoppingList> {
  const response = await fetch(
    `/api/shopping-list?from=${from}&scope=${scope}`,
    { credentials: 'include' },
  ).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, FAILED.load)
  }
  const data = await response.json()
  return { ...data, scope: planScopeOf(data, scope) }
}

/** Makes the plan's list from its meals planned from `from` on. */
export async function makeShoppingList(
  scope: PlanScopeName,
  from: string,
): Promise<ShoppingList> {
  const response = await fetch(
    '/api/shopping-list',
    sendTo('POST', { from, scope }),
  ).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, FAILED.make)
  }
  const data = await response.json()
  return data.list
}

/**
 * The list of the plan `scope` asks for, from `from` on. The first visit
 * makes a list as soon as there's a plan to make it from, as it does when
 * the list is only things people added, or a new shop's. It's made for the
 * plan the list came from, which is the person's own when they asked for
 * the household's and are in none.
 */
export async function openShoppingList(
  scope: PlanScopeName,
  from: string,
): Promise<PlanShoppingList> {
  const state = await fetchShoppingList(scope, from)
  if (state.planned === 0 || (state.list && state.list.meals > 0)) return state
  return {
    list: await makeShoppingList(state.scope, from),
    planned: state.planned,
    changed: false,
    scope: state.scope,
  }
}

/**
 * Checks an item off the list, or back on, in the shop from `from` on, which
 * starts a new shop when the last one's over.
 */
export async function checkShoppingItem(
  scope: PlanScopeName,
  id: number,
  checked: boolean,
  from: string,
) {
  const response = await fetch(
    `/api/shopping-list/items/${id}`,
    sendTo('PATCH', { checked, from, scope }),
  ).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, FAILED.check)
  }
}

/**
 * Adds things to the list for the shop from `from` on, making a list when
 * there's none, and returns the list.
 */
export async function addShoppingItems(
  scope: PlanScopeName,
  from: string,
  names: string[],
): Promise<ShoppingList> {
  const response = await fetch(
    '/api/shopping-list/items',
    sendTo('POST', { from, names, scope }),
  ).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, FAILED.add)
  }
  const data = await response.json()
  return data.list
}

/** Takes something people added off the list. */
export async function removeShoppingItem(
  scope: PlanScopeName,
  id: number,
): Promise<void> {
  const response = await fetch(
    `/api/shopping-list/items/${id}`,
    sendTo('DELETE', { scope }),
  ).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, FAILED.remove)
  }
}
