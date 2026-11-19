/** @jest-environment node */
import { syncShoppingList } from './sync-shopping-list'
import { memoryOutbox } from '@/utils/shopping-list-outbox/storage'
import type {
  KeptChange,
  OutboxStore,
} from '@/utils/shopping-list-outbox/types'

const check = (itemId: number, userId = 7): KeptChange => ({
  kind: 'check',
  scope: 'household',
  itemId,
  checked: true,
  from: '2026-11-19',
  userId,
  at: 0,
})

// The site's open pages, which the worker tells what it sent
const page = { postMessage: jest.fn() }
let store: OutboxStore
// Who the session says is signed in, and how each change is answered
let session: object
let answer: number | 'offline'

beforeEach(async () => {
  store = memoryOutbox()
  await store.add(check(1))
  await store.add(check(2))
  session = { user: { id: 7 } }
  answer = 204
  Object.defineProperty(globalThis, 'self', {
    configurable: true,
    value: { clients: { matchAll: jest.fn(async () => [page]) } },
  })
  globalThis.fetch = jest.fn(async (url: string) => {
    if (url === '/api/auth/session') return Response.json(session)
    if (answer === 'offline') throw new TypeError('Failed to fetch')
    return new Response(undefined, { status: answer })
  }) as never
})

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'self')
})

const sent = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.map(([url]) => String(url))
    .filter(url => url.includes('/items/'))

describe('service-worker/sync-shopping-list', () => {
  it('sends the changes of whoever’s signed in, then tells the open pages', async () => {
    await syncShoppingList(store)

    expect(sent()).toEqual([
      '/api/shopping-list/items/1',
      '/api/shopping-list/items/2',
    ])
    expect(await store.all()).toEqual([])
    expect(page.postMessage).toHaveBeenCalledWith({
      type: 'shopping-list-sent',
      sent: 2,
      dropped: 0,
    })
  })

  it('sends nothing while nobody’s signed in, leaving the changes', async () => {
    session = {}

    await syncShoppingList(store)

    expect(sent()).toEqual([])
    expect(await store.all()).toHaveLength(2)
  })

  it('sends only the signed-in person’s, under their session', async () => {
    session = { user: { id: 8 } }

    await syncShoppingList(store)

    expect(sent()).toEqual([])
    expect(await store.all()).toEqual([])
    expect(page.postMessage).not.toHaveBeenCalled()
  })

  it.each([
    ['the server can’t take them yet', 503],
    ['the connection’s gone again', 'offline' as const],
  ])(
    'fails, for Background Sync to try again later, when %s',
    async (_, failing) => {
      answer = failing

      await expect(syncShoppingList(store)).rejects.toThrow(
        'Some of the shopping list’s changes are left to send',
      )
      expect(await store.all()).toHaveLength(2)
    },
  )
})
