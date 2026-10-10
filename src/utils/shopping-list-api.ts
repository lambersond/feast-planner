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

/** Checks an item off the list, or back on. */
export async function checkShoppingItem(id: number, checked: boolean) {
  const response = await fetch(`/api/shopping-list/items/${id}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ checked }),
  }).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, 'That couldn’t be saved. Try again.')
  }
}
