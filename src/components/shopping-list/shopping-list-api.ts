import { FAILED } from './constants'
import { planScopeOf } from '@/utils/meal-plan-api'
import { fetchPantry } from '@/utils/pantry-api'
import { sendChange } from '@/utils/shopping-list-outbox/send'
import { sendAs } from '@/utils/shopping-list-outbox/utils'
import type { PlanShoppingList, SavedList, ShownLists } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'

// What went wrong, in the API's words when it says
async function failure(response: Response | void, fallback: string) {
  const body = await response?.json().catch(() => {})
  return new Error(typeof body?.message === 'string' ? body.message : fallback)
}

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
    sendAs('POST', { from, scope }),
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
 * new shop's, for the plan the list came from. `onMade` is told when it's
 * made, as what was loaded is from before.
 */
async function opened(
  state: PlanShoppingList,
  from: string,
  onMade?: VoidFunction,
): Promise<PlanShoppingList> {
  if (state.planned === 0 || (state.list && state.list.meals > 0)) return state
  const made = await makeShoppingList(state.scope, from)
  onMade?.()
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
  onMade?: VoidFunction,
) {
  if (loaded.status === 'rejected') throw loaded.reason
  return opened(loaded.value, from, onMade)
}

// The household's list and the person's own, from `from` on, loaded
// together and each opened as the first visit does. The household's comes
// back as their own when they're in none, so that's the one list. When one
// can't be loaded or made, the other shows, saying which couldn't; when
// neither can, it fails. `onMade` is told when one was made.
async function openLists(
  from: string,
  onMade?: VoidFunction,
): Promise<ShownLists> {
  const [household, own] = await Promise.allSettled([
    fetchShoppingList('household', from),
    fetchShoppingList('me', from),
  ])
  if (household.status === 'fulfilled' && household.value.scope === 'me') {
    return { me: await opened(household.value, from, onMade) }
  }

  const [shared, mine] = await Promise.allSettled([
    openLoaded(household, from, onMade),
    openLoaded(own, from, onMade),
  ])
  if (shared.status === 'rejected') {
    if (mine.status === 'rejected') throw shared.reason
    return { me: mine.value, failed: 'household' }
  }
  return mine.status === 'fulfilled'
    ? { household: shared.value, me: mine.value }
    : { household: shared.value, failed: 'me' }
}

// The pantry the lists leave things off for, or that it couldn't be loaded
const loadPantry = (
  today: string,
): Promise<Pick<ShownLists, 'pantry' | 'pantryFailed'>> =>
  fetchPantry(today).then(
    pantry => ({ pantry }),
    () => ({ pantryFailed: true }),
  )

/**
 * The household's list and the person's own, from `from` on, as
 * `openLists` has them, with the pantry they leave things off for, loaded
 * at the same time, so they load again together. When the pantry can't be
 * loaded, the lists still show, saying it couldn't.
 */
export async function openShoppingLists(
  from: string,
  onMade?: VoidFunction,
): Promise<ShownLists> {
  const [lists, pantry] = await Promise.all([
    openLists(from, onMade),
    loadPantry(from),
  ])
  return { ...lists, ...pantry }
}

/**
 * Checks an item off the list, or back on, in the shop from `from` on, which
 * starts a new shop when the last one's over. Without a connection, it
 * rejects as fetch does, so the change can be kept to send later; so do
 * adding and removing.
 */
export async function checkShoppingItem(
  scope: PlanScopeName,
  id: number,
  checked: boolean,
  from: string,
) {
  const response = await sendChange({
    kind: 'check',
    scope,
    itemId: id,
    checked,
    from,
  })
  if (!response.ok) {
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
  const response = await sendChange({ kind: 'add', scope, names, from })
  if (!response.ok) {
    throw await failure(response, FAILED.add)
  }
  const data = await response.json()
  return { list: data.list, scope: planScopeOf(data, scope) }
}

/** Takes something people added off the list. */
export async function removeShoppingItem(
  scope: PlanScopeName,
  id: number,
  from: string,
): Promise<void> {
  const response = await sendChange({ kind: 'remove', scope, itemId: id, from })
  if (!response.ok) {
    throw await failure(response, FAILED.remove)
  }
}
