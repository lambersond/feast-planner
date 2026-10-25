import { planScopeOf } from './meal-plan-api'
import type { PlanScopeName } from '@/schemas/household-schema'
import type {
  ShoppingList,
  ShoppingListState,
} from '@/schemas/shopping-list-schema'

// What went wrong, in the API's words when it says
async function failure(response: Response | void, fallback: string) {
  const body = await response?.json().catch(() => {})
  return new Error(typeof body?.message === 'string' ? body.message : fallback)
}

/** A list, with the plan it's for. */
export type PlanShoppingList = ShoppingListState & { scope: PlanScopeName }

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
export async function fetchShoppingList(
  scope: PlanScopeName,
  from: string,
): Promise<PlanShoppingList> {
  const response = await fetch(
    `/api/shopping-list?from=${from}&scope=${scope}`,
    { credentials: 'include' },
  ).catch(() => {})

  if (!response?.ok) {
    throw await failure(
      response,
      'Your shopping list couldn’t be loaded. Refresh the page to try again.',
    )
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
    throw await failure(
      response,
      'Your shopping list couldn’t be made. Try again.',
    )
  }
  const data = await response.json()
  return data.list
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
    throw await failure(response, 'That couldn’t be saved. Try again.')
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
    throw await failure(response, 'That couldn’t be added. Try again.')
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
    throw await failure(response, 'That couldn’t be removed. Try again.')
  }
}
