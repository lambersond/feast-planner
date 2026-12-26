import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { ShoppingListPage } from '../shopping-list-page'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { householdState } from '@/utils/household-fixtures'
import { addDays, toDateKey } from '@/utils/meal-schedule'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { ShoppingListItem, ShoppingListState } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({ redirect: jest.fn() }))

const TODAY = toDateKey(new Date())
const TOMORROW = addDays(TODAY, 1)

// The onions a dish planned for tomorrow's dinner needs
const onions = (id: number, amount: string, dish: string) => ({
  id,
  key: 'onion',
  name: 'Onions',
  amount,
  recipes: [dish],
  checked: false,
  custom: false,
  uses: {
    meals: [
      { date: TOMORROW, slot: 'dinner' as const, amount, dishes: [dish] },
    ],
    dishes: [{ recipeId: id, title: dish, amount, meals: 1 }],
  },
})

const added = (id: number, name: string): ShoppingListItem => ({
  id,
  key: name.toLowerCase(),
  name,
  amount: '',
  recipes: [],
  checked: false,
  custom: true,
  uses: { meals: [], dishes: [] },
})

const stateOf = (...items: ShoppingListItem[]): ShoppingListState => ({
  list: { firstDay: TODAY, lastDay: TOMORROW, meals: 1, items },
  planned: 1,
  changed: false,
})

// The lists as the API keeps them: the household's, shared, and the
// person's own, which only they see
let lists: Record<PlanScopeName, ShoppingListState>
// What each list is once it's made again from its plan
let remade: Record<PlanScopeName, ShoppingListState>
let nextId: number

const body = (init?: RequestInit) => JSON.parse(String(init?.body ?? '{}'))

const json = (data: unknown, status = 200) =>
  Promise.resolve({ ok: true, status, json: () => Promise.resolve(data) })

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

// A change to a plan's list, as the API makes it
function change(
  url: string,
  method: string,
  scope: PlanScopeName,
  sent: { checked?: boolean; names?: string[] },
) {
  const items = lists[scope].list?.items ?? []
  if (method === 'PATCH') {
    const id = Number(url.split('/').at(-1))
    const checked = items.map(item =>
      item.id === id ? { ...item, checked: Boolean(sent.checked) } : item,
    )
    lists[scope] = stateOf(...checked)
    return json({}, 204)
  }
  if (url === '/api/shopping-list/items') {
    const more = (sent.names ?? []).map(name =>
      added((nextId += 1), name[0].toUpperCase() + name.slice(1)),
    )
    lists[scope] = stateOf(...items, ...more)
  } else {
    lists[scope] = remade[scope]
  }
  return json({ list: lists[scope].list, scope }, 201)
}

function answer(url: string, init?: RequestInit) {
  if (url === '/api/household') return json(IN_A_HOUSEHOLD)
  // The pantry the lists load with, which has nothing
  if (url.startsWith('/api/pantry')) {
    return json({ items: [], scope: 'household' })
  }
  if (init?.method) {
    const sent = body(init)
    return change(url, init.method, sent.scope, sent)
  }
  const { searchParams } = new URL(url, 'http://localhost')
  const scope = searchParams.get('scope') === 'me' ? 'me' : 'household'
  return json({ ...lists[scope], scope })
}

// The changes sent, each with the plan it named
const changes = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method)
    .map(([url, init]) => `${init?.method} ${url} ${body(init).scope}`)

const toBuyRows = () =>
  within(screen.getByRole('list', { name: 'To buy' }))
    .getAllByRole('listitem')
    .map(row => row.textContent)

beforeEach(() => {
  localStorage.clear()
  resetHouseholdState()
  forgetPlanScope()
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  nextId = 100
  lists = {
    household: stateOf(onions(1, '2', 'Soup')),
    me: stateOf(onions(21, '1', 'Omelette')),
  }
  remade = {
    household: stateOf(onions(1, '3', 'Soup')),
    me: stateOf(onions(21, '1', 'Omelette')),
  }
  globalThis.fetch = jest.fn(answer) as never
})

describe('the household’s shopping list and the person’s own, as one', () => {
  it('shows both on one list, changing each on its own list', async () => {
    const user = userEvent.setup()
    render(<ShoppingListPage />)

    // The household's onions and their own, two lines, theirs tagged
    expect(await screen.findByText('For The Smiths and you')).toBeVisible()
    expect(screen.getByText('2 meals through tomorrow')).toBeVisible()
    expect(toBuyRows()).toEqual([
      'Onions, 2Soup',
      'Onions, 1, Just youOmelette',
    ])

    // Checking their own leaves the household's to buy
    await user.click(
      screen.getByRole('checkbox', { name: /^Onions ?, 1 ?, Just you/ }),
    )
    expect(toBuyRows()).toEqual(['Onions, 2Soup'])
    expect(screen.getByText('1 of 2 checked off')).toBeVisible()

    // Milk just for them, then bread for the household
    const field = screen.getByRole('textbox', { name: 'Add to the list' })
    await user.click(screen.getByRole('switch', { name: 'Just for me' }))
    await user.type(field, 'milk{Enter}')
    expect(await screen.findByText('Added Milk, just for you.')).toBeVisible()
    await user.click(screen.getByRole('switch', { name: 'Just for me' }))
    await user.type(field, 'bread{Enter}')
    expect(await screen.findByText('Added Bread.')).toBeVisible()
    expect(toBuyRows()).toEqual([
      'BreadAdded by hand',
      'Milk, Just youAdded by you',
      'Onions, 2Soup',
    ])

    expect(changes()).toEqual([
      'PATCH /api/shopping-list/items/21 me',
      'POST /api/shopping-list/items me',
      'POST /api/shopping-list/items household',
    ])
  })

  it('shows the person’s own onion right below the household’s onions', async () => {
    lists.household = stateOf(onions(1, '2', 'Soup'), {
      ...onions(2, '1 tsp', 'Soup'),
      key: 'onion powder',
      name: 'Onion powder',
    })
    lists.me = stateOf({ ...onions(21, '1', 'Omelette'), name: 'Onion' })
    render(<ShoppingListPage />)

    await screen.findByText('For The Smiths and you')
    expect(toBuyRows()).toEqual([
      'Onion powder, 1 tspSoup',
      'Onions, 2Soup',
      'Onion, 1, Just youOmelette',
    ])
  })

  it('updates both lists once a plan has changed', async () => {
    const user = userEvent.setup()
    render(<ShoppingListPage />)
    await screen.findByText('For The Smiths and you')

    // Meals were planned on another device, as the tab comes back to say
    lists.household = { ...lists.household, changed: true }
    lists.me = { ...lists.me, changed: true }
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(
      await screen.findByText(
        /^The household’s meal plan and your own have changed since this list was made\./,
      ),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Update list' }))

    await waitFor(() =>
      expect(toBuyRows()).toEqual([
        'Onions, 3Soup',
        'Onions, 1, Just youOmelette',
      ]),
    )
    expect(changes()).toEqual([
      'POST /api/shopping-list household',
      'POST /api/shopping-list me',
    ])
    expect(screen.queryByRole('button', { name: 'Update list' })).toBeNull()
  })

  it('takes the person’s own part off once their plan has nothing on it', async () => {
    const user = userEvent.setup()
    // Their own meals were taken off the plan since their list was made
    lists.me = { ...lists.me, planned: 0, changed: true }
    remade.household = lists.household
    remade.me = {
      list: { firstDay: TODAY, lastDay: TODAY, meals: 0, items: [] },
      planned: 0,
      changed: false,
    }
    render(<ShoppingListPage />)

    expect(
      await screen.findByText(
        /^Your own meal plan has changed since this list was made\./,
      ),
    ).toBeVisible()
    expect(screen.getByText('2 meals through tomorrow')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Update list' }))

    // Just the household's, as nothing's left of their own
    await waitFor(() => expect(toBuyRows()).toEqual(['Onions, 2Soup']))
    expect(screen.getByText('For The Smiths')).toBeVisible()
    expect(screen.getByText('1 meal through tomorrow')).toBeVisible()
    expect(screen.queryByText('Just you')).toBeNull()
    expect(screen.queryByText(/changed since this list was made/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Update list' })).toBeNull()
    expect(changes()).toEqual([
      'POST /api/shopping-list household',
      'POST /api/shopping-list me',
    ])
  })
})
