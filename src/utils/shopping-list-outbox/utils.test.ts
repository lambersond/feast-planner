import { changeRequest, outcomeOf } from './utils'
import type { ShoppingListChange } from './types'

const FROM = '2026-11-19'

describe('utils/shopping-list-outbox/utils', () => {
  it.each<[string, ShoppingListChange, string, string, object]>([
    [
      'a check',
      {
        kind: 'check',
        itemId: 4,
        checked: true,
        scope: 'household',
        from: FROM,
      },
      'PATCH',
      '/api/shopping-list/items/4',
      { checked: true, from: FROM, scope: 'household' },
    ],
    [
      'an add',
      { kind: 'add', names: ['Milk', 'eggs'], scope: 'me', from: FROM },
      'POST',
      '/api/shopping-list/items',
      { from: FROM, names: ['Milk', 'eggs'], scope: 'me' },
    ],
    [
      'a remove',
      { kind: 'remove', itemId: 9, scope: 'household', from: FROM },
      'DELETE',
      '/api/shopping-list/items/9',
      { scope: 'household' },
    ],
  ])('sends %s as the API takes it', (_, change, method, url, body) => {
    const [address, init] = changeRequest(change)

    expect(address).toBe(url)
    expect(init).toMatchObject({ method, credentials: 'include' })
    expect(JSON.parse(String(init.body))).toEqual(body)
  })

  it.each([
    [200, 'sent'],
    [201, 'sent'],
    [204, 'sent'],
    // The item's gone, the change doesn't make sense now, or the list's full
    [404, 'dropped'],
    [400, 'dropped'],
    [422, 'dropped'],
    // Not signed in now, too busy or too slow: for later
    [401, 'later'],
    [408, 'later'],
    [429, 'later'],
    [500, 'later'],
    [503, 'later'],
  ])('takes an answer of %i as %s', (status, outcome) => {
    expect(outcomeOf(status)).toBe(outcome)
  })
})
