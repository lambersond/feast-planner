import { act, renderHook, waitFor } from '@testing-library/react'
import { useShoppingList } from './use-shopping-list'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { watchConnection } from '@/utils/connectivity-store'
import { householdState } from '@/utils/household-fixtures'
import {
  clearOutbox,
  keepChange,
  sendFromHere,
} from '@/utils/shopping-list-outbox/outbox'
import type { HouseholdState, ShoppingList } from '@/schemas/types'

// Signed in, as the list's page is only shown to someone who is
jest.mock('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: { user: { id: 7 } } }),
}))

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

// The pantry the lists load with, which has nothing
const PANTRY = '/api/pantry'

function answer(url: string, init?: RequestInit) {
  if (url === '/api/household') {
    return household
      ? reply({ body: household })
      : Promise.reject(new TypeError('Failed to fetch'))
  }
  if (url.startsWith(PANTRY)) {
    return reply({ body: { items: [], scope: 'household' } })
  }
  return reply(replies[callOf(url, init)] ?? { status: 204 })
}

// The lists' calls, without the household's and the pantry's
const calls = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(
      ([url]) => url !== '/api/household' && !String(url).startsWith(PANTRY),
    )
    .map(([url, init]) => callOf(String(url), init))

beforeEach(async () => {
  await clearOutbox()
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

// What shows of each line: its name, plan, and whether it's checked
// off or waiting to sync
const shown = (result: { current: ReturnType<typeof useShoppingList> }) =>
  [...result.current.view.toBuy, ...result.current.view.done].map(
    ({ id, scope, checked, waiting }) =>
      [id, scope, checked && 'checked', waiting && 'waiting']
        .filter(Boolean)
        .join(' '),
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

  it('loads the lists again once it’s made them, for the copy saved of them, which shows offline, to have them', async () => {
    replies['GET me'] = { body: { planned: 1, changed: false, scope: 'me' } }
    replies['POST me'] = {
      status: 201,
      body: { list: listOf(onions(21, '1')) },
    }
    jest.useFakeTimers()

    try {
      const { result } = renderList()
      await waitFor(() => expect(lines(result)).toHaveLength(2))
      expect(calls()).toEqual(['GET household', 'GET me', 'POST me'])
      replies['GET me'] = {
        body: { list: listOf(onions(21, '1')), planned: 1, changed: false },
      }

      await act(() => jest.advanceTimersByTimeAsync(2000))

      expect(calls().slice(3)).toEqual(['GET household', 'GET me'])
    } finally {
      jest.useRealTimers()
    }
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

  it('loads the lists again once changes saved online settle, for the copy saved of them, which shows offline, to have them', async () => {
    jest.useFakeTimers()

    try {
      const { result } = renderList()
      await waitFor(() => expect(lines(result)).toHaveLength(2))
      await act(() => result.current.toggle(result.current.view.toBuy[0]))
      await act(() => jest.advanceTimersByTimeAsync(1000))
      await act(() => result.current.toggle(result.current.view.toBuy[0]))
      await act(() => jest.advanceTimersByTimeAsync(1999))
      expect(calls().slice(2)).toEqual(['PATCH household', 'PATCH me'])

      await act(() => jest.advanceTimersByTimeAsync(1))

      expect(calls().slice(4)).toEqual(['GET household', 'GET me'])
    } finally {
      jest.useRealTimers()
    }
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

  describe('offline', () => {
    // The lists, with a thing added to each
    beforeEach(() => {
      for (const scope of ['household', 'me'] as const) {
        const id = scope === 'me' ? 21 : 1
        replies[`GET ${scope}`] = {
          body: {
            list: listOf(onions(id, '2'), onions(id + 1, '', true)),
            planned: 2,
            changed: false,
            scope,
          },
        }
      }
    })

    it('keeps checks and removes on the device, showing them waiting, and sends them in turn once it’s back', async () => {
      let online = false
      jest.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online)
      const { result } = renderList()
      await waitFor(() => expect(result.current.view.toBuy).toHaveLength(4))
      const [, shared, own] = result.current.view.toBuy

      await act(() => result.current.toggle(own))
      await act(() =>
        result.current.remove(shared, document.createElement('button')),
      )

      expect(calls().slice(2)).toEqual([])
      expect(shown(result)).toEqual([
        '1 household',
        '22 me',
        '21 me checked waiting',
      ])
      expect(result.current.error).toBeUndefined()

      // Back online, the lists load again as the server has them now
      online = true
      replies['GET household'] = {
        body: { list: listOf(onions(1, '2')), planned: 2, changed: false },
      }
      replies['GET me'] = {
        body: {
          list: listOf(
            { ...onions(21, '2'), checked: true },
            onions(22, '', true),
          ),
          planned: 2,
          changed: false,
        },
      }
      await act(() => sendFromHere(7))

      expect(calls().slice(2)).toEqual([
        'PATCH me',
        'DELETE household',
        'GET household',
        'GET me',
      ])
      expect(shown(result)).toEqual(['1 household', '22 me', '21 me checked'])
      jest.restoreAllMocks()
    })

    it('leaves out someone else’s changes waiting on the device, sending the person’s own straight away', async () => {
      // As kept by whoever was signed in here before
      await keepChange({
        kind: 'check',
        scope: 'me',
        itemId: 21,
        checked: true,
        from: '2026-10-12',
        userId: 8,
        at: 0,
      })
      const { result } = renderList()
      await waitFor(() => expect(result.current.view.toBuy).toHaveLength(4))
      expect(shown(result)).toContain('21 me')

      await act(() => result.current.toggle(result.current.view.toBuy[0]))

      expect(calls().slice(2)).toEqual(['PATCH household'])
      expect(shown(result)).toContain('1 household checked')
    })

    it('keeps a check whose connection fails as it’s sent, as it shows, without saying it failed', async () => {
      const { result } = renderList()
      await waitFor(() => expect(result.current.view.toBuy).toHaveLength(4))
      // Sent, and tried again straight away, as the browser says it's online
      jest
        .mocked(globalThis.fetch)
        .mockRejectedValueOnce(new TypeError('Failed to fetch'))
        .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      // As the app follows its requests, so it knows it's offline now
      const stopWatching = watchConnection()

      await act(() => result.current.toggle(result.current.view.toBuy[2]))
      await settle()
      stopWatching()

      expect(shown(result)).toContain('21 me checked waiting')
      expect(result.current.error).toBeUndefined()
    })

    it('sends what’s waiting with the next change once the site answers again, though only a failed request said it couldn’t be reached', async () => {
      const { result } = renderList()
      await waitFor(() => expect(result.current.view.toBuy).toHaveLength(4))
      // A request dropped, and its retry, while the browser still says it's
      // online
      jest
        .mocked(globalThis.fetch)
        .mockRejectedValueOnce(new TypeError('Failed to fetch'))
        .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      const stopWatching = watchConnection()
      await act(() => result.current.toggle(result.current.view.toBuy[2]))
      await settle()
      expect(shown(result)).toContain('21 me checked waiting')

      await act(() => result.current.toggle(result.current.view.toBuy[0]))
      await settle()
      stopWatching()

      expect(calls().slice(-4)).toEqual([
        'PATCH me',
        'PATCH household',
        'GET household',
        'GET me',
      ])
      expect(shown(result).filter(line => line.includes('waiting'))).toEqual([])
    })

    it('sends a change made online behind those still waiting, after them, in order', async () => {
      const { result } = renderList()
      await waitFor(() => expect(result.current.view.toBuy).toHaveLength(4))
      // The server couldn't take the first, so it's waiting
      replies['PATCH me'] = { status: 503 }
      jest
        .mocked(globalThis.fetch)
        .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      await act(() => result.current.toggle(result.current.view.toBuy[2]))
      await settle()
      replies['PATCH me'] = { status: 204 }

      await act(() => result.current.toggle(result.current.view.toBuy[0]))
      await settle()

      expect(calls().slice(2)).toEqual([
        // The first, which failed, was kept, and tried again straight away
        'PATCH me',
        'PATCH me',
        // The second was kept behind it, and both were sent in turn
        'PATCH me',
        'PATCH household',
        'GET household',
        'GET me',
      ])
    })

    it('keeps what shows when catching up offline loads the copy saved before', async () => {
      let online = true
      jest.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online)
      const { result } = renderList()
      await waitFor(() => expect(result.current.view.toBuy).toHaveLength(4))
      await act(() => result.current.toggle(result.current.view.toBuy[0]))

      // Offline, the worker answers with the lists as they were loaded
      online = false
      tabBack()
      await settle()

      expect(shown(result)).toContain('1 household checked')
      jest.restoreAllMocks()
    })
  })
})
