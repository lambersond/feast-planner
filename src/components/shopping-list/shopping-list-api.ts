import { FAILED } from './constants'
import { planScopeOf } from '@/utils/meal-plan-api'
import type { PlanShoppingList, SavedList, ShownLists } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'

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

/**
 * Makes the plan's list from its meals planned from `from` on, with the plan
 * it's made for.
 */
export async function makeShoppingList(
  scope: PlanScopeName,
  from: string,
): Promise<SavedList> {
  const response = await fetch(
    '/api/shopping-list',
    sendTo('POST', { from, scope }),
  ).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, FAILED.make)
  }
  const data = await response.json()
  return { list: data.list, scope: planScopeOf(data, scope) }
}

/**
 * A list as the first visit opens it: made as soon as there's a plan to
 * make it from, as it is when the list is only things people added, or a
 * new shop's, for the plan the list came from.
 */
async function opened(
  state: PlanShoppingList,
  from: string,
): Promise<PlanShoppingList> {
  if (state.planned === 0 || (state.list && state.list.meals > 0)) return state
  const made = await makeShoppingList(state.scope, from)
  return {
    list: made.list,
    planned: state.planned,
    changed: false,
    scope: state.scope,
  }
}

// A list loaded, opened as the first visit does, or why it couldn't be
async function openLoaded(
  loaded: PromiseSettledResult<PlanShoppingList>,
  from: string,
) {
  if (loaded.status === 'rejected') throw loaded.reason
  return opened(loaded.value, from)
}

/**
 * The household's list and the person's own, from `from` on, loaded
 * together and each opened as the first visit does. The household's comes
 * back as their own when they're in none, so that's the one list. When one
 * can't be loaded or made, the other shows, saying which couldn't; when
 * neither can, it fails.
 */
export async function openShoppingLists(from: string): Promise<ShownLists> {
  const [household, own] = await Promise.allSettled([
    fetchShoppingList('household', from),
    fetchShoppingList('me', from),
  ])
  if (household.status === 'fulfilled' && household.value.scope === 'me') {
    return { me: await opened(household.value, from) }
  }

  const [shared, mine] = await Promise.allSettled([
    openLoaded(household, from),
    openLoaded(own, from),
  ])
  if (shared.status === 'rejected') {
    if (mine.status === 'rejected') throw shared.reason
    return { me: mine.value, failed: 'household' }
  }
  return mine.status === 'fulfilled'
    ? { household: shared.value, me: mine.value }
    : { household: shared.value, failed: 'me' }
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
 * there's none, and returns the list, with the plan it's on.
 */
export async function addShoppingItems(
  scope: PlanScopeName,
  from: string,
  names: string[],
): Promise<SavedList> {
  const response = await fetch(
    '/api/shopping-list/items',
    sendTo('POST', { from, names, scope }),
  ).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, FAILED.add)
  }
  const data = await response.json()
  return { list: data.list, scope: planScopeOf(data, scope) }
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
