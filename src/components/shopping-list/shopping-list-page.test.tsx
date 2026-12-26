import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { ShoppingListPage } from './shopping-list-page'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { householdState } from '@/utils/household-fixtures'
import { toDateKey } from '@/utils/meal-schedule'
import type { HouseholdState, ShoppingList } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
// The address has no plan in it, which the plan switch would choose
jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
  usePathname: () => '/shopping-list',
  useRouter: () => ({ replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

const LIST: ShoppingList = {
  firstDay: '2026-10-12',
  lastDay: '2026-10-14',
  meals: 3,
  items: [
    {
      id: 1,
      key: 'beef',
      name: 'Beef',
      amount: '1 lb',
      recipes: ['Chili'],
      checked: false,
      custom: false,
      uses: {
        meals: [
          {
            date: '2026-10-13',
            slot: 'dinner',
            amount: '1 lb',
            dishes: ['Chili'],
          },
        ],
        dishes: [{ recipeId: 2, title: 'Chili', amount: '1 lb', meals: 1 }],
      },
    },
    {
      id: 2,
      key: 'flour',
      name: 'Flour',
      amount: '4 cups',
      recipes: ['Pancakes', 'Bread'],
      checked: false,
      custom: false,
      uses: {
        meals: [
          {
            date: '2026-10-12',
            slot: 'breakfast',
            amount: '3 cups',
            dishes: ['Pancakes'],
          },
          {
            date: '2026-10-13',
            slot: 'dinner',
            amount: '1 cup',
            dishes: ['Bread'],
          },
        ],
        dishes: [
          { recipeId: 1, title: 'Pancakes', amount: '3 cups', meals: 1 },
          { recipeId: 3, title: 'Bread', amount: '1 cup', meals: 1 },
        ],
      },
    },
  ],
}

// Things people added themselves, after the recipes' on the list
const added = (id: number, name: string, checked = false) => ({
  id,
  key: name.toLowerCase(),
  name,
  amount: '',
  recipes: [],
  checked,
  custom: true,
  uses: { meals: [], dishes: [] },
})

// The list, with things added after its recipe items, as the API has it
const withAdded = (...items: ReturnType<typeof added>[]): ShoppingList => ({
  ...LIST,
  items: [...LIST.items, ...items],
})

// A list of only what was added, as before anything's planned
const onlyAdded = (...items: ReturnType<typeof added>[]): ShoppingList => ({
  firstDay: '2026-10-12',
  lastDay: '2026-10-12',
  meals: 0,
  items,
})

type Reply = { status?: number; body?: unknown }

const reply = ({ status = 200, body = {} }: Reply) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

// What the API answers: the list and plan, making a list, checking an
// item, adding things and removing one
let shown: Reply
let made: Reply
let checked: Reply
let addedTo: Reply
let removed: Reply
// What GET /api/household gives; it fails without
let household: HouseholdState | undefined
// The person's own list, as the page asks for it beside the household's
let mine: Reply | undefined

// The household's list as the API gives it, saying which plan it's for:
// out of a household, it's the person's own
const householdsList = (): Reply => {
  const body = shown.body as object | undefined
  if (!body || 'scope' in body) return shown
  return { ...shown, body: { ...body, scope: household ? 'household' : 'me' } }
}

const ITEMS = '/api/shopping-list/items'

beforeEach(() => {
  localStorage.clear()
  resetHouseholdState()
  forgetPlanScope()
  household = undefined
  mine = undefined
  shown = { body: { list: LIST, planned: 3, changed: false } }
  made = { status: 201, body: { list: LIST } }
  checked = { status: 204 }
  addedTo = { status: 201, body: { list: LIST } }
  removed = { status: 204 }
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
    if (init?.method === 'POST' && url === ITEMS) return reply(addedTo)
    if (init?.method === 'POST') return reply(made)
    if (init?.method === 'PATCH') return reply(checked)
    if (init?.method === 'DELETE') return reply(removed)
    if (url === '/api/household') {
      return household
        ? reply({ body: household })
        : Promise.reject(new TypeError('Failed to fetch'))
    }
    // The pantry the lists load with, which has nothing
    if (url.startsWith('/api/pantry')) {
      return reply({ body: { items: [], scope: 'me' } })
    }
    return reply(url.endsWith('&scope=me') ? (mine ?? shown) : householdsList())
  }) as never
})

// The calls made with a method, to an address when it's given
const calls = (method?: string, url?: string) =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(
      ([to, init]) =>
        (init as RequestInit)?.method === method && (!url || to === url),
    )

const toBuy = () => screen.getByRole('list', { name: 'To buy' })
const toBuyRows = () =>
  within(toBuy())
    .getAllByRole('listitem')
    .map(row => row.textContent)
const addField = () => screen.findByRole('textbox', { name: 'Add to the list' })

// A grouped list: picking how, one group, and the rows in it
const groupBy = async (name: string) =>
  userEvent.click(await screen.findByRole('radio', { name }))
const group = (name: RegExp | string) =>
  within(screen.getByRole('region', { name }))
const rows = (name: RegExp | string) =>
  group(name)
    .getAllByRole('listitem')
    .map(row => row.textContent)

// The plan each change named, by method
const changes = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.body)
    .map(
      ([, init]) => `${init?.method} ${JSON.parse(String(init?.body)).scope}`,
    )

describe('components/shopping-list', () => {
  it('sends someone who isn’t signed in home', () => {
    jest
      .mocked(useSession)
      .mockReturnValue({ status: 'unauthenticated' } as never)

    render(<ShoppingListPage />)

    expect(redirect).toHaveBeenCalledWith('/')
  })

  it('sends nobody away offline, when who’s signed in can’t be checked', () => {
    jest
      .mocked(useSession)
      .mockReturnValue({ status: 'unauthenticated' } as never)
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)

    try {
      render(<ShoppingListPage />)

      expect(redirect).not.toHaveBeenCalled()
      expect(screen.getByRole('status')).toBeInTheDocument()
    } finally {
      jest.restoreAllMocks()
    }
  })

  it('shows the list, as of today', async () => {
    render(<ShoppingListPage />)

    expect(await screen.findByText('Flour')).toBeInTheDocument()
    expect(screen.getByText(/^For 3 meals through /)).toBeInTheDocument()
    expect(screen.getByText('0 of 2 checked off')).toBeInTheDocument()
    expect(within(toBuy()).getAllByRole('checkbox')).toHaveLength(2)
    expect(screen.getByText('Pancakes, Bread')).toBeInTheDocument()
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `/api/shopping-list?from=${toDateKey(new Date())}&scope=household`,
      expect.anything(),
    )
    expect(calls('POST')).toHaveLength(0)
  })

  it('makes a first list from the plan straight away', async () => {
    shown = { body: { planned: 3, changed: false } }

    render(<ShoppingListPage />)

    expect(await screen.findByText('Flour')).toBeInTheDocument()
    expect(calls('POST')).toHaveLength(1)
    // Out of a household, the list is the person's own
    expect(JSON.parse(calls('POST')[0][1]?.body as string)).toEqual({
      from: toDateKey(new Date()),
      scope: 'me',
    })
  })

  it('checks things off, tucking them away', async () => {
    render(<ShoppingListPage />)

    await userEvent.click(
      await screen.findByRole('checkbox', { name: /Flour/ }),
    )

    expect(
      within(toBuy()).queryByRole('checkbox', { name: /Flour/ }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('1 of 2 checked off')).toBeInTheDocument()
    const shown = screen.getByRole('button', { name: 'Checked off (1)' })
    expect(shown).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(shown)

    const done = screen.getByRole('region', { name: 'Checked off (1)' })
    expect(within(done).getByRole('checkbox', { name: /Flour/ })).toBeChecked()
    // In the shop from today, which starts a new one when the last is over
    expect(calls('PATCH')[0]).toEqual([
      '/api/shopping-list/items/2',
      expect.objectContaining({
        body: JSON.stringify({
          checked: true,
          from: toDateKey(new Date()),
          scope: 'me',
        }),
      }),
    ])
  })

  it('says when everything’s checked off', async () => {
    shown = {
      body: {
        list: {
          ...LIST,
          items: LIST.items.map(item => ({ ...item, checked: true })),
        },
        planned: 3,
        changed: false,
      },
    }

    render(<ShoppingListPage />)

    expect(
      await screen.findByText('You’ve got everything on the list.'),
    ).toBeInTheDocument()
  })

  it('takes a check back when it can’t be saved', async () => {
    checked = { status: 500 }
    render(<ShoppingListPage />)

    await userEvent.click(
      await screen.findByRole('checkbox', { name: /Flour/ }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That couldn’t be saved. Try again.',
    )
    expect(
      within(toBuy()).getByRole('checkbox', { name: /Flour/ }),
    ).not.toBeChecked()
  })

  it('offers to update the list when the plan has changed', async () => {
    shown = { body: { list: LIST, planned: 4, changed: true } }
    made = {
      status: 201,
      body: { list: { ...LIST, meals: 4, lastDay: '2026-10-15' } },
    }
    render(<ShoppingListPage />)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Update list' }),
    )

    expect(await screen.findByText(/For 4 meals/)).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Update list' }),
    ).not.toBeInTheDocument()
  })

  it('says when nothing’s planned, and offers to plan', async () => {
    shown = { body: { planned: 0, changed: false } }
    render(<ShoppingListPage />)

    expect(
      await screen.findByRole('link', { name: 'Plan meals' }),
    ).toHaveAttribute('href', '/plan')
    expect(screen.getByText('Nothing to shop for yet')).toBeInTheDocument()
    expect(
      screen.getByText(/fills in from their recipes. You can add other things/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('textbox', { name: 'Add to the list' }),
    ).toBeInTheDocument()
    expect(calls('POST')).toHaveLength(0)
  })

  it('copies what’s left to buy', async () => {
    const user = userEvent.setup()
    shown = {
      body: {
        list: {
          ...LIST,
          items: [
            { ...LIST.items[0], checked: true },
            LIST.items[1],
            { id: 3, name: 'Salt', amount: '', recipes: [], checked: false },
          ],
        },
        planned: 3,
        changed: false,
      },
    }
    render(<ShoppingListPage />)

    await user.click(await screen.findByRole('button', { name: 'Copy list' }))

    await expect(navigator.clipboard.readText()).resolves.toBe(
      'Flour, 4 cups\nSalt',
    )
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
  })

  it('shows and copies amounts as a recipe’s page does', async () => {
    const user = userEvent.setup()
    const flour = { ...LIST.items[1], amount: '1 1/2 cups + 2 tbsp' }
    shown = {
      body: { list: { ...LIST, items: [flour] }, planned: 3, changed: false },
    }
    render(<ShoppingListPage />)

    expect(await screen.findByText(', 1½ cups + 2 tbsp')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Copy list' }))

    await expect(navigator.clipboard.readText()).resolves.toBe(
      'Flour, 1½ cups + 2 tbsp',
    )
  })

  it('catches up when the tab comes back into view', async () => {
    render(<ShoppingListPage />)
    await screen.findByText('Flour')

    shown = {
      body: {
        list: { ...LIST, items: [{ ...LIST.items[1], checked: true }] },
        planned: 3,
        changed: false,
      },
    }
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    await waitFor(() =>
      expect(screen.queryByText('Beef')).not.toBeInTheDocument(),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Checked off (1)' }),
    )
    expect(
      within(screen.getByRole('region', { name: 'Checked off (1)' })).getByText(
        'Flour',
      ),
    ).toBeInTheDocument()
  })

  describe('grouping', () => {
    it('groups by meal, with what each meal needs', async () => {
      render(<ShoppingListPage />)

      await groupBy('Meal')

      expect(screen.getByRole('radio', { name: 'Meal' })).toBeChecked()
      const titles = screen
        .getAllByRole('region')
        .map(region => region.querySelector('h2')?.textContent)
      expect(titles).toEqual([
        expect.stringMatching(/^Breakfast/),
        expect.stringMatching(/^Dinner/),
      ])
      expect(rows(/^Breakfast/)).toEqual(['Flour, 3 cups'])
      // The meal has two dishes, so each thing says which needs it
      expect(group(/^Dinner/).getByText('Bread, Chili')).toBeInTheDocument()
      expect(rows(/^Dinner/)).toEqual(['Beef, 1 lbChili', 'Flour, 1 cupBread'])
    })

    it('groups by dish, A to Z', async () => {
      render(<ShoppingListPage />)

      await groupBy('Dish')

      expect(
        screen
          .getAllByRole('region')
          .map(region => region.querySelector('h2')?.textContent),
      ).toEqual(['Bread', 'Chili', 'Pancakes'])
      expect(rows('Pancakes')).toEqual(['Flour, 3 cups'])
    })

    it('keeps checks in place, shared by every group', async () => {
      render(<ShoppingListPage />)
      await groupBy('Meal')

      await userEvent.click(
        group(/^Breakfast/).getByRole('checkbox', { name: /Flour/ }),
      )

      expect(
        group(/^Dinner/).getByRole('checkbox', { name: /Flour/ }),
      ).toBeChecked()
      expect(screen.getByText('1 of 2 checked off')).toBeInTheDocument()
    })

    it('copies what’s left the way it’s grouped', async () => {
      const user = userEvent.setup()
      render(<ShoppingListPage />)
      await user.click(await screen.findByRole('radio', { name: 'Meal' }))
      await user.click(group(/^Dinner/).getByRole('checkbox', { name: /Beef/ }))

      await user.click(screen.getByRole('button', { name: 'Copy list' }))

      await expect(navigator.clipboard.readText()).resolves.toMatch(
        /^Breakfast .+\nFlour, 3 cups\n\nDinner .+\nFlour, 1 cup$/,
      )
    })

    it('remembers the grouping in this browser', async () => {
      const { unmount } = render(<ShoppingListPage />)
      await groupBy('Dish')
      unmount()

      render(<ShoppingListPage />)

      expect(await screen.findByRole('radio', { name: 'Dish' })).toBeChecked()
    })

    it('asks to update a list made before it could be grouped', async () => {
      shown = {
        body: {
          list: {
            ...LIST,
            items: LIST.items.map(item => ({
              ...item,
              uses: { meals: [], dishes: [] },
            })),
          },
          planned: 3,
          changed: false,
        },
      }
      render(<ShoppingListPage />)

      await groupBy('Meal')

      expect(
        screen.getByText(/made before it could be grouped/),
      ).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Update list' }))
      expect(calls('POST')).toHaveLength(1)
    })
  })

  it('says when the list can’t be loaded, with nothing to add to', async () => {
    shown = { status: 500 }

    render(<ShoppingListPage />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your shopping list couldn’t be loaded.',
    )
    expect(
      screen.queryByRole('textbox', { name: 'Add to the list' }),
    ).not.toBeInTheDocument()
  })

  describe('things people add', () => {
    it('adds things to a list with no plan, making the list', async () => {
      const user = userEvent.setup()
      // Out of a household, the API gives the person's own
      shown = { body: { planned: 0, changed: false, scope: 'me' } }
      addedTo = {
        status: 201,
        body: { list: onlyAdded(added(10, 'Milk'), added(11, 'Eggs')) },
      }
      render(<ShoppingListPage />)

      await user.type(await addField(), 'milk, eggs{Enter}')

      expect(
        await screen.findByText('Added Milk and Eggs.'),
      ).toBeInTheDocument()
      expect(JSON.parse(calls('POST', ITEMS)[0][1]?.body as string)).toEqual({
        from: toDateKey(new Date()),
        names: ['milk', 'eggs'],
        scope: 'me',
      })
      expect(toBuyRows()).toEqual(['EggsAdded by you', 'MilkAdded by you'])
      expect(screen.getByText('0 of 2 checked off')).toBeInTheDocument()
      // Nothing's planned, so there are no meals to say, or group by
      expect(screen.queryByText(/^For \d+ meal/)).not.toBeInTheDocument()
      expect(screen.queryByRole('radio')).not.toBeInTheDocument()
      expect(
        screen.queryByText('Nothing to shop for yet'),
      ).not.toBeInTheDocument()
      // Making a list from the plan is left for when there is one
      expect(calls('POST', '/api/shopping-list')).toHaveLength(0)
    })

    it('mixes what’s added into the list, A to Z, to check off', async () => {
      shown = {
        body: {
          list: withAdded(added(10, 'Coffee'), added(11, 'apples')),
          planned: 3,
          changed: false,
          scope: 'me',
        },
      }
      render(<ShoppingListPage />)

      await screen.findByText('Coffee')

      expect(toBuyRows()).toEqual([
        'applesAdded by you',
        'Beef, 1 lbChili',
        'CoffeeAdded by you',
        'Flour, 4 cupsPancakes, Bread',
      ])
      expect(screen.getByText('0 of 4 checked off')).toBeInTheDocument()

      await userEvent.click(screen.getByRole('checkbox', { name: /Coffee/ }))

      expect(calls('PATCH')[0][0]).toBe('/api/shopping-list/items/10')
      expect(screen.getByText('1 of 4 checked off')).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Checked off (1)' }),
      ).toBeInTheDocument()
    })

    it('can remove only what was added', async () => {
      shown = {
        body: {
          list: withAdded(added(10, 'Coffee')),
          planned: 3,
          changed: false,
        },
      }
      render(<ShoppingListPage />)

      expect(
        await screen.findByRole('button', { name: 'Remove Coffee' }),
      ).toBeInTheDocument()
      expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(
        1,
      )
    })

    it('removes what was added, moving on to the next thing', async () => {
      const user = userEvent.setup()
      shown = {
        body: {
          list: withAdded(added(10, 'Coffee'), added(11, 'Apples')),
          planned: 3,
          changed: false,
        },
      }
      render(<ShoppingListPage />)

      await user.click(
        await screen.findByRole('button', { name: 'Remove Apples' }),
      )

      expect(screen.queryByText('Apples')).not.toBeInTheDocument()
      expect(calls('DELETE')).toEqual([
        ['/api/shopping-list/items/11', expect.anything()],
      ])
      expect(screen.getByRole('checkbox', { name: /Beef/ })).toHaveFocus()
      expect(screen.getByText('0 of 3 checked off')).toBeInTheDocument()
    })

    it('moves on to the thing before when the last is removed', async () => {
      const user = userEvent.setup()
      shown = {
        body: {
          list: withAdded(added(10, 'Zucchini')),
          planned: 3,
          changed: false,
        },
      }
      render(<ShoppingListPage />)

      await user.click(
        await screen.findByRole('button', { name: 'Remove Zucchini' }),
      )

      expect(screen.getByRole('checkbox', { name: /Flour/ })).toHaveFocus()
    })

    it('moves on to adding once nothing’s left', async () => {
      const user = userEvent.setup()
      shown = {
        body: {
          list: onlyAdded(added(10, 'Milk')),
          planned: 0,
          changed: false,
        },
      }
      render(<ShoppingListPage />)

      await user.click(
        await screen.findByRole('button', { name: 'Remove Milk' }),
      )

      expect(await addField()).toHaveFocus()
      expect(screen.getByText('Nothing to shop for yet')).toBeInTheDocument()
    })

    it('moves on to what’s checked off when it’s tucked away', async () => {
      const user = userEvent.setup()
      shown = {
        body: {
          list: onlyAdded(added(10, 'Milk'), added(11, 'Eggs', true)),
          planned: 0,
          changed: false,
        },
      }
      render(<ShoppingListPage />)

      await user.click(
        await screen.findByRole('button', { name: 'Remove Milk' }),
      )

      // Not to adding, which would open a phone's keyboard over the list
      expect(
        screen.getByRole('button', { name: 'Checked off (1)' }),
      ).toHaveFocus()
    })

    it('wraps long names, as of links, rather than running off the row', async () => {
      const link = 'amazon.com/dp/B0CHX1W1XY-paper-towels-12pk'
      shown = {
        body: { list: onlyAdded(added(10, link)), planned: 0, changed: false },
      }
      render(<ShoppingListPage />)

      const name = await screen.findByText(link)
      expect(name.parentElement?.parentElement).toHaveClass(
        'min-w-0',
        'wrap-anywhere',
      )
    })

    it('puts back what couldn’t be removed', async () => {
      const user = userEvent.setup()
      shown = {
        body: {
          list: withAdded(added(10, 'Coffee'), added(11, 'Apples')),
          planned: 3,
          changed: false,
          scope: 'me',
        },
      }
      removed = {
        status: 404,
        body: { error: 'NOT_FOUND', message: 'That isn’t on your list.' },
      }
      render(<ShoppingListPage />)

      await user.click(
        await screen.findByRole('button', { name: 'Remove Coffee' }),
      )

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That isn’t on your list.',
      )
      expect(toBuyRows()).toEqual([
        'ApplesAdded by you',
        'Beef, 1 lbChili',
        'CoffeeAdded by you',
        'Flour, 4 cupsPancakes, Bread',
      ])
    })

    it('shows what was added first when grouped, in the order it was added', async () => {
      const user = userEvent.setup()
      shown = {
        body: {
          list: withAdded(added(11, 'Coffee'), added(10, 'Apples', true)),
          planned: 3,
          changed: false,
          scope: 'me',
        },
      }
      render(<ShoppingListPage />)

      await groupBy('Meal')

      const titles = () =>
        screen
          .getAllByRole('region')
          .map(region => region.querySelector('h2')?.textContent)
      expect(titles()).toEqual([
        'Added by you',
        expect.stringMatching(/^Breakfast/),
        expect.stringMatching(/^Dinner/),
      ])
      expect(rows('Added by you')).toEqual(['Apples', 'Coffee'])
      expect(
        group('Added by you').getByRole('button', { name: 'Remove Coffee' }),
      ).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Copy list' }))

      await expect(navigator.clipboard.readText()).resolves.toMatch(
        /^Added by you\nCoffee\n\nBreakfast /,
      )

      await groupBy('Dish')

      expect(titles()).toEqual(['Added by you', 'Bread', 'Chili', 'Pancakes'])
    })

    it('copies what was added with the rest, A to Z', async () => {
      const user = userEvent.setup()
      shown = {
        body: {
          list: withAdded(added(10, 'Coffee'), added(11, 'Apples', true)),
          planned: 3,
          changed: false,
        },
      }
      render(<ShoppingListPage />)

      await user.click(await screen.findByRole('button', { name: 'Copy list' }))

      await expect(navigator.clipboard.readText()).resolves.toBe(
        'Beef, 1 lb\nCoffee\nFlour, 4 cups',
      )
    })

    it('shows a list of only what was added without grouping it', async () => {
      localStorage.setItem('feast-planner:shopping-list-grouping', 'meal')
      shown = {
        body: {
          list: onlyAdded(added(10, 'Milk'), added(11, 'Bread')),
          planned: 0,
          changed: false,
        },
      }
      render(<ShoppingListPage />)

      expect(await screen.findByText('Milk')).toBeInTheDocument()
      expect(within(toBuy()).getAllByRole('checkbox')).toHaveLength(2)
      expect(screen.queryByRole('radio')).not.toBeInTheDocument()
      expect(
        screen.queryByText(/made before it could be grouped/),
      ).not.toBeInTheDocument()
      expect(screen.queryByText(/^For \d+ meal/)).not.toBeInTheDocument()
      expect(
        screen.queryByText(/don’t list any ingredients/),
      ).not.toBeInTheDocument()
    })

    it('says when the plan’s recipes list nothing to buy', async () => {
      shown = {
        body: {
          list: { ...onlyAdded(added(10, 'Milk')), meals: 2 },
          planned: 2,
          changed: false,
        },
      }
      render(<ShoppingListPage />)

      expect(
        await screen.findByText(
          'The recipes on your plan don’t list any ingredients yet.',
        ),
      ).toBeInTheDocument()
      expect(screen.getByText('Milk')).toBeInTheDocument()
      expect(screen.getByText(/^For 2 meals/)).toBeInTheDocument()
    })

    it('fills a list of only what was added in from the plan', async () => {
      shown = {
        body: {
          list: onlyAdded(added(10, 'Milk')),
          planned: 3,
          changed: true,
        },
      }
      made = { status: 201, body: { list: withAdded(added(10, 'Milk')) } }

      render(<ShoppingListPage />)

      expect(await screen.findByText('Flour')).toBeInTheDocument()
      expect(screen.getByText('Milk')).toBeInTheDocument()
      expect(calls('POST', '/api/shopping-list')).toHaveLength(1)
      expect(
        screen.queryByRole('button', { name: 'Update list' }),
      ).not.toBeInTheDocument()
    })
  })

  describe('in a household', () => {
    const IN_A_HOUSEHOLD = householdState({
      household: {
        id: 7,
        name: 'The Testers',
        displayName: 'The Testers',
        members: [],
        invites: [],
        youOwn: true,
        full: false,
      },
    })
    // The person's own list, with nothing planned for it or on it
    const NOTHING_OF_THEIR_OWN: Reply = {
      body: { planned: 0, changed: false, scope: 'me' },
    }
    beforeEach(() => {
      household = IN_A_HOUSEHOLD
      shown = {
        body: { list: LIST, planned: 3, changed: false, scope: 'household' },
      }
      mine = NOTHING_OF_THEIR_OWN
    })

    it('shows the household’s list, saying whose it is, with no plan switch', async () => {
      render(<ShoppingListPage />)

      // A long household name wraps, rather than widening the page
      expect(await screen.findByText('For The Testers')).toHaveClass(
        'wrap-anywhere',
      )
      // Under whose it is, the meals it's for don't say "For" again
      expect(screen.getByText(/^3 meals through /)).toBeInTheDocument()
      // Both lists show on the one page, so there's no switching between
      expect(screen.queryByRole('group', { name: 'Plan for' })).toBeNull()
      expect(screen.queryByRole('radio', { name: 'Just me' })).toBeNull()
      // With nothing of their own, nothing is theirs alone
      expect(screen.queryByText('Just you')).toBeNull()
      expect(
        screen.getByRole('switch', { name: 'Just for me' }),
      ).toBeInTheDocument()
      for (const scope of ['household', 'me']) {
        expect(globalThis.fetch).toHaveBeenCalledWith(
          `/api/shopping-list?from=${toDateKey(new Date())}&scope=${scope}`,
          expect.anything(),
        )
      }
    })

    it('shows both whichever plan this device shows elsewhere, leaving it chosen', async () => {
      localStorage.setItem('feast-planner:plan-scope', 'me')
      mine = {
        body: {
          list: onlyAdded(added(10, 'Milk')),
          planned: 0,
          changed: false,
          scope: 'me',
        },
      }
      render(<ShoppingListPage />)

      expect(await screen.findByText('Flour')).toBeInTheDocument()
      expect(screen.getByText('Milk')).toBeInTheDocument()
      expect(localStorage.getItem('feast-planner:plan-scope')).toBe('me')
    })

    it('shows the person’s own list with the household’s, each of its lines saying it’s theirs', async () => {
      mine = {
        body: {
          list: onlyAdded(added(10, 'Milk')),
          planned: 0,
          changed: false,
          scope: 'me',
        },
      }
      render(<ShoppingListPage />)

      expect(
        await screen.findByText('For The Testers and you'),
      ).toBeInTheDocument()
      expect(toBuyRows()).toEqual([
        'Beef, 1 lbChili',
        'Flour, 4 cupsPancakes, Bread',
        'Milk, Just youAdded by you',
      ])
      // Its checkbox says so too, as in "Milk, Just you"
      expect(
        screen.getByRole('checkbox', { name: /^Milk ?, Just you/ }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('checkbox', { name: /^Flour/ }),
      ).not.toHaveAccessibleName(/Just you/)
      expect(
        screen.getByRole('button', { name: 'Remove Milk, just you' }),
      ).toBeInTheDocument()
      expect(screen.getByText('0 of 3 checked off')).toBeInTheDocument()
    })

    it('makes and changes the person’s own list when the household’s came back as theirs', async () => {
      shown = { body: { planned: 3, changed: false, scope: 'me' } }
      render(<ShoppingListPage />)
      // They left on another device, so from now on their household loads
      // as none, and the list made is there when the page loads it again
      household = householdState()
      shown = { body: { list: LIST, planned: 3, changed: false, scope: 'me' } }

      expect(await screen.findByText('Flour')).toBeInTheDocument()
      expect(changes()).toEqual(['POST me'])
      expect(screen.queryByRole('switch', { name: 'Just for me' })).toBeNull()
      expect(screen.getByText(/^For 3 meals through /)).toBeInTheDocument()
    })

    it('says when the household’s plan has changed since its list was made', async () => {
      shown = {
        body: { list: LIST, planned: 4, changed: true, scope: 'household' },
      }
      render(<ShoppingListPage />)

      expect(
        await screen.findByText(
          /^The household’s meal plan has changed since this list was made\./,
        ),
      ).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Update list' }))

      // Their own list has nothing to make it from
      await waitFor(() => expect(changes()).toEqual(['POST household']))
    })

    it('names nobody for what members added to the household’s list', async () => {
      shown = {
        body: {
          list: withAdded(added(10, 'Milk')),
          planned: 3,
          changed: false,
          scope: 'household',
        },
      }
      mine = {
        body: {
          list: onlyAdded(added(20, 'Eggs')),
          planned: 0,
          changed: false,
          scope: 'me',
        },
      }
      render(<ShoppingListPage />)
      await screen.findByText('Milk')

      // Whoever added it, as the list doesn't keep who did; on their own
      // list, it's theirs
      expect(toBuyRows()).toContain('MilkAdded by hand')
      expect(toBuyRows()).toContain('Eggs, Just youAdded by you')
      await groupBy('Meal')
      expect(rows('Added by hand')).toEqual(['Milk'])
      expect(rows('Added by you · Just you')).toEqual(['Eggs, Just you'])
      await groupBy('Dish')
      expect(rows('Added by hand')).toEqual(['Milk'])
    })

    it('moves on from the last thing to buy to what’s checked off, not to the switch', async () => {
      const user = userEvent.setup()
      shown = {
        body: {
          list: onlyAdded(added(10, 'Milk'), added(11, 'Eggs', true)),
          planned: 0,
          changed: false,
          scope: 'household',
        },
      }
      render(<ShoppingListPage />)

      await user.click(
        await screen.findByRole('button', { name: 'Remove Milk' }),
      )

      expect(
        screen.getByRole('button', { name: 'Checked off (1)' }),
      ).toHaveFocus()
    })

    it('loads the lists again when an add for the household goes on the person’s own, as after they left it', async () => {
      mine = {
        body: {
          list: onlyAdded(added(20, 'Milk')),
          planned: 0,
          changed: false,
          scope: 'me',
        },
      }
      render(<ShoppingListPage />)
      await screen.findByText('Flour')
      // They left on another device, so it's their own list from now on
      const theirs = {
        list: onlyAdded(added(20, 'Milk'), added(30, 'Bread')),
        scope: 'me',
      }
      addedTo = { status: 201, body: theirs }
      shown = { body: { ...theirs, planned: 0, changed: false } }
      household = householdState()

      await userEvent.type(await addField(), 'bread{Enter}')

      // Their own, once, and nothing of the household's
      await waitFor(() =>
        expect(toBuyRows()).toEqual(['BreadAdded by you', 'MilkAdded by you']),
      )
      expect(screen.queryByRole('switch', { name: 'Just for me' })).toBeNull()
    })

    it('says only that the household’s list couldn’t be loaded when the person’s own is empty', async () => {
      shown = { status: 500 }
      render(<ShoppingListPage />)

      expect(
        await screen.findByText(
          'The household’s list couldn’t be loaded. Refresh to try again.',
        ),
      ).toBeInTheDocument()
      expect(screen.queryByText('Nothing to shop for yet')).toBeNull()
    })

    it('has no switch out of a household', async () => {
      household = householdState()
      shown = { body: { list: LIST, planned: 3, changed: false, scope: 'me' } }
      render(<ShoppingListPage />)

      expect(
        await screen.findByText(/^For 3 meals through /),
      ).toBeInTheDocument()
      await act(async () => {})
      expect(screen.queryByRole('group', { name: 'Plan for' })).toBeNull()
      expect(screen.queryByRole('switch', { name: 'Just for me' })).toBeNull()
      expect(screen.queryByText('Just you')).toBeNull()
    })
  })
})
