import type { SendOutcome, ShoppingListChange } from './types'

/**
 * A request to the shopping list's API, sent as JSON, whose body says
 * which plan's list it's for.
 */
export const sendAs = (method: 'POST' | 'PATCH' | 'DELETE', body: object) => ({
  method,
  credentials: 'include' as const,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})

/** The request that makes a change, as the API takes it. */
export function changeRequest(
  change: ShoppingListChange,
): [string, RequestInit] {
  const { scope, from } = change
  switch (change.kind) {
    case 'check': {
      const { itemId, checked } = change
      return [
        `/api/shopping-list/items/${itemId}`,
        sendAs('PATCH', { checked, from, scope }),
      ]
    }
    case 'add': {
      return [
        '/api/shopping-list/items',
        sendAs('POST', { from, names: change.names, scope }),
      ]
    }
    case 'remove': {
      return [
        `/api/shopping-list/items/${change.itemId}`,
        sendAs('DELETE', { scope }),
      ]
    }
  }
}

// Answers that say to try again later: not signed in now, as once a
// session's run out, and the server too busy or taking too long
const LATER = new Set([401, 408, 429])

/**
 * What became of a change the API answered with `status`: saved; dropped
 * when it can't be applied, as when the item's gone or the list's full;
 * or left to send again later, when the server can't take it now.
 */
export function outcomeOf(status: number): SendOutcome {
  if (status >= 200 && status < 300) return 'sent'
  if (status >= 400 && status < 500 && !LATER.has(status)) return 'dropped'
  return 'later'
}
