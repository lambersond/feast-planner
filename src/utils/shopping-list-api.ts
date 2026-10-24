import type {
  ShoppingList,
  ShoppingListState,
} from '@/schemas/shopping-list-schema'

// What went wrong, in the API's words when it says
async function failure(response: Response | void, fallback: string) {
  const body = await response?.json().catch(() => {})
  return new Error(typeof body?.message === 'string' ? body.message : fallback)
}

/** The signed-in user's shopping list, compared with their plan from `from` on. */
export async function fetchShoppingList(
  from: string,
): Promise<ShoppingListState> {
  const response = await fetch(`/api/shopping-list?from=${from}`, {
    credentials: 'include',
  }).catch(() => {})

  if (!response?.ok) {
    throw await failure(
      response,
      'Your shopping list couldn’t be loaded. Refresh the page to try again.',
    )
  }
  return response.json()
}

/** Makes the list from the meals planned from `from` on. */
export async function makeShoppingList(from: string): Promise<ShoppingList> {
  const response = await fetch('/api/shopping-list', {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ from }),
  }).catch(() => {})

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
  id: number,
  checked: boolean,
  from: string,
) {
  const response = await fetch(`/api/shopping-list/items/${id}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ checked, from }),
  }).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, 'That couldn’t be saved. Try again.')
  }
}

/**
 * Adds things to the list for the shop from `from` on, making a list when
 * there's none, and returns the list.
 */
export async function addShoppingItems(
  from: string,
  names: string[],
): Promise<ShoppingList> {
  const response = await fetch('/api/shopping-list/items', {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ from, names }),
  }).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, 'That couldn’t be added. Try again.')
  }
  const data = await response.json()
  return data.list
}

/** Takes something the person added off the list. */
export async function removeShoppingItem(id: number): Promise<void> {
  const response = await fetch(`/api/shopping-list/items/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  }).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, 'That couldn’t be removed. Try again.')
  }
}
