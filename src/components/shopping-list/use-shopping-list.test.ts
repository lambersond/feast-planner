import { act, renderHook, waitFor } from '@testing-library/react'
import { useShoppingList } from './use-shopping-list'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { householdState } from '@/utils/household-fixtures'
import type { HouseholdState, ShoppingList } from '@/schemas/types'

const onions = (id: number, amount: string, custom = false) => ({
  id,
  key: 'onion',
  name: 'Onions',
  amount,
  recipes: custom ? [] : ['Soup'],
  checked: false,
  custom,
  uses: { meals: [], dishes: [] },
})

const listOf = (...items: ReturnType<typeof onions>[]): ShoppingList => ({
  firstDay: '2026-10-12',
  lastDay: '2026-10-14',
  meals: 2,
  items,
})

const IN_A_HOUSEHOLD = householdState({
  household: {
    id: 7,
    name: 'The Smiths',
    displayName: 'The Smiths',
    members: [],
    invites: [],
    youOwn: true,
    full: false,
  },
})

type Reply = { status?: number; body?: unknown }

const reply = ({ status = 200, body = {} }: Reply) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

// What the API answers, by method and the plan asked for, as "GET me"
let replies: Record<string, Reply>
// What GET /api/household gives; it fails without
let household: HouseholdState | undefined

// The method and plan of a call, as `replies` has them
function callOf(url: string, init?: RequestInit) {
  const method = init?.method ?? 'GET'
  const scope = init?.body
    ? JSON.parse(String(init.body)).scope
    : new URL(url, 'http://localhost').searchParams.get('scope')
  return `${method} ${scope}`
}

function answer(url: string, init?: RequestInit) {
  if (url === '/api/household') {
    return household
      ? reply({ body: household })
      : Promise.reject(new TypeError('Failed to fetch'))
  }
  return reply(replies[callOf(url, init)] ?? { status: 204 })
}

const calls = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([url]) => url !== '/api/household')
    .map(([url, init]) => callOf(String(url), init))

beforeEach(() => {
  resetHouseholdState()
  forgetPlanScope()
  household = IN_A_HOUSEHOLD
  replies = {
    'GET household': {
      body: {
        list: listOf(onions(1, '2')),
        planned: 2,
        changed: false,
        scope: 'household',
      },
    },
    'GET me': {
      body: {
        list: listOf(onions(21, '1')),
        planned: 2,
        changed: false,
        scope: 'me',
      },
    },
  }
  globalThis.fetch = jest.fn(answer) as never
})

const renderList = () => renderHook(() => useShoppingList('item'))

// Once what's been asked for has answered
const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 0)))

const tabBack = () =>
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })

// Each line shown, as "Onions 2 household"
const lines = (result: { current: ReturnType<typeof useShoppingList> }) =>
  result.current.view.toBuy.map(
    ({ name, amount, scope }) => `${name} ${amount} ${scope}`,
  )

describe('components/shopping-list/use-shopping-list', () => {
  it('loads the household’s list and the person’s own at once', async () => {
    let finish: VoidFunction | undefined
    const held = new Promise<void>(resolve => {
      finish = resolve
    })
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) =>
      held.then(() => answer(url, init)),
    ) as never

    const { result } = renderList()

    // Both are asked for before either answers
    await waitFor(() => expect(calls()).toEqual(['GET household', 'GET me']))
    expect(result.current.loading).toBe(true)
    await act(async () => finish?.())
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(lines(result)).toEqual(['Onions 2 household', 'Onions 1 me'])
    expect(result.current.inHousehold).toBe(true)
    expect(result.current.heading.owner).toBe('For The Smiths and you')
  })

  it.each([
    [
      'their own',
      'GET me',
      ['Onions 2 household'],
      'Your own list couldn’t be loaded. Refresh to try again.',
    ],
    [
      'the household’s',
      'GET household',
      ['Onions 1 me'],
      'The household’s list couldn’t be loaded. Refresh to try again.',
    ],
  ])(
    'shows the list that loaded when %s couldn’t be',
    async (_, failing, shown, said) => {
      replies[failing] = { status: 500 }

      const { result } = renderList()

      await waitFor(() => expect(result.current.notLoaded).toBe(said))
      expect(lines(result)).toEqual(shown)
    },
  )

  it('says the list couldn’t be loaded when neither could', async () => {
    const shared = replies['GET household']
    replies['GET household'] = { status: 500 }
    replies['GET me'] = { status: 500 }

    const { result } = renderList()

    await waitFor(() =>
      expect(result.current.notLoaded).toBe(
        'Your shopping list couldn’t be loaded. Refresh the page to try again.',
      ),
    )
    expect(result.current.lists).toBeUndefined()

    // Catching up, the one that loads shows, saying the other didn't
    replies['GET household'] = shared
    tabBack()
    await waitFor(() => expect(lines(result)).toEqual(['Onions 2 household']))
    expect(result.current.notLoaded).toBe(
      'Your own list couldn’t be loaded. Refresh to try again.',
    )
  })

  it('keeps both lists showing when catching up can’t load one of them', async () => {
    const { result } = renderList()
    await waitFor(() => expect(lines(result)).toHaveLength(2))
    replies['GET me'] = { status: 500 }

    tabBack()
    await settle()

    expect(lines(result)).toEqual(['Onions 2 household', 'Onions 1 me'])
    expect(result.current.notLoaded).toBeUndefined()
  })

  it('loads both again once the household’s list comes back as the person’s own, as after they left it', async () => {
    const { result } = renderList()
    await waitFor(() => expect(result.current.inHousehold).toBe(true))
    // They left on another device, and their household couldn't be loaded
    // again to say so
    replies['GET household'] = replies['GET me']
    household = undefined
    tabBack()
    // Loading them again waits, as the page does for it
    let finish: VoidFunction | undefined
    const held = new Promise<void>(resolve => {
      finish = resolve
    })
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) =>
      held.then(() => answer(url, init)),
    ) as never

    await waitFor(() => expect(result.current.loading).toBe(true))
    await act(async () => finish?.())
    await waitFor(() => expect(lines(result)).toEqual(['Onions 1 me']))
    expect(result.current.inHousehold).toBe(false)
  })

  it('makes both lists on the first visit, and both again to update them', async () => {
    replies['GET household'] = {
      body: { planned: 2, changed: false, scope: 'household' },
    }
    replies['GET me'] = { body: { planned: 1, changed: false, scope: 'me' } }
    replies['POST household'] = {
      status: 201,
      body: { list: listOf(onions(1, '2')) },
    }
    replies['POST me'] = {
      status: 201,
      body: { list: listOf(onions(21, '1')) },
    }

    const { result } = renderList()

    await waitFor(() =>
      expect(lines(result)).toEqual(['Onions 2 household', 'Onions 1 me']),
    )
    expect(calls()).toEqual([
      'GET household',
      'GET me',
      'POST household',
      'POST me',
    ])

    replies['POST me'] = {
      status: 201,
      body: { list: listOf(onions(21, '3')) },
    }
    await act(() => result.current.make())

    expect(calls().slice(4)).toEqual(['POST household', 'POST me'])
    expect(lines(result)).toEqual(['Onions 2 household', 'Onions 3 me'])
    expect(result.current.making).toBe(false)
  })

  it('says when a list couldn’t be made again, showing the other made', async () => {
    const { result } = renderList()
    await waitFor(() => expect(lines(result)).toHaveLength(2))
    replies['POST household'] = {
      status: 201,
      body: { list: listOf(onions(1, '5')) },
    }
    replies['POST me'] = { status: 500 }

    await act(() => result.current.make())

    expect(result.current.error).toBe(
      'Your shopping list couldn’t be made. Try again.',
    )
    expect(lines(result)).toEqual(['Onions 5 household', 'Onions 1 me'])
  })

  it('loads the lists again when the household’s is made as the person’s own, as after they left it', async () => {
    const { result } = renderList()
    await waitFor(() => expect(result.current.inHousehold).toBe(true))
    household = householdState()
    const theirs = { list: listOf(onions(21, '3')), scope: 'me' }
    replies['POST household'] = { status: 201, body: theirs }
    replies['POST me'] = { status: 201, body: theirs }
    replies['GET household'] = {
      body: { ...theirs, planned: 2, changed: false },
    }

    await act(() => result.current.make())

    // Their own once, not as the household's too
    await waitFor(() => expect(lines(result)).toEqual(['Onions 3 me']))
    expect(result.current.inHousehold).toBe(false)
  })

  it('makes the one list out of a household, from the household’s answer', async () => {
    household = householdState()
    // Out of a household, the household's list is the person's own
    replies['GET household'] = {
      body: { planned: 2, changed: false, scope: 'me' },
    }
    replies['GET me'] = replies['GET household']
    replies['POST me'] = {
      status: 201,
      body: { list: listOf(onions(21, '1')) },
    }

    const { result } = renderList()

    await waitFor(() => expect(lines(result)).toEqual(['Onions 1 me']))
    expect(calls()).toEqual(['GET household', 'GET me', 'POST me'])
    expect(result.current.inHousehold).toBe(false)
    expect(result.current.view.toBuy[0].own).toBe(false)
  })

  it('checks off and removes each thing on the list it’s on', async () => {
    replies['GET household'] = {
      body: {
        list: listOf(onions(1, '2'), onions(2, '', true)),
        planned: 2,
        changed: false,
        scope: 'household',
      },
    }
    replies['GET me'] = {
      body: {
        list: listOf(onions(21, '1'), onions(22, '', true)),
        planned: 2,
        changed: false,
        scope: 'me',
      },
    }
    const { result } = renderList()
    await waitFor(() => expect(result.current.view.toBuy).toHaveLength(4))
    const [, shared, own, ownAdded] = result.current.view.toBuy
    const button = document.createElement('button')

    await act(() => result.current.toggle(own))
    await act(() => result.current.remove(shared, button))
    await act(() => result.current.remove(ownAdded, button))

    expect(calls().slice(2)).toEqual([
      'PATCH me',
      'DELETE household',
      'DELETE me',
    ])
    expect(lines(result)).toEqual(['Onions 2 household'])
    expect(result.current.view.done.map(({ scope }) => scope)).toEqual(['me'])
  })
})
