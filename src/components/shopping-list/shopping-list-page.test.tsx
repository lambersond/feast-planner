import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { ShoppingListPage } from './shopping-list-page'
import { useModals } from '@/hooks/use-modals'
import { toDateKey } from '@/utils/meal-schedule'
import type { ShoppingList } from '@/schemas/shopping-list-schema'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({ redirect: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

const openModal = jest.fn()

const LIST: ShoppingList = {
  firstDay: '2026-10-12',
  lastDay: '2026-10-14',
  meals: 3,
  items: [
    {
      id: 1,
      name: 'Beef',
      amount: '1 lb',
      recipes: ['Chili'],
      checked: false,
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
      name: 'Flour',
      amount: '4 cups',
      recipes: ['Pancakes', 'Bread'],
      checked: false,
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

type Reply = { status?: number; body?: unknown }

const reply = ({ status = 200, body = {} }: Reply) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

// What the API answers: the list and plan, making a list, checking an item
let shown: Reply
let made: Reply
let checked: Reply

beforeEach(() => {
  localStorage.clear()
  shown = { body: { list: LIST, planned: 3, changed: false } }
  made = { status: 201, body: { list: LIST } }
  checked = { status: 204 }
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  jest.mocked(useModals).mockReturnValue({ openModal, closeModal: jest.fn() })
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
    if (init?.method === 'POST') return reply(made)
    if (init?.method === 'PATCH') return reply(checked)
    return reply(shown)
  }) as never
})

const calls = (method?: string) =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => (init as RequestInit)?.method === method)

const toBuy = () => screen.getByRole('list', { name: 'To buy' })

// A grouped list: picking how, one group, and the rows in it
const groupBy = async (name: string) =>
  userEvent.click(await screen.findByRole('radio', { name }))
const group = (name: RegExp | string) =>
  within(screen.getByRole('region', { name }))
const rows = (name: RegExp | string) =>
  group(name)
    .getAllByRole('listitem')
    .map(row => row.textContent)

describe('components/shopping-list', () => {
  it('shows the list, as of today', async () => {
    render(<ShoppingListPage />)

    expect(await screen.findByText('Flour')).toBeInTheDocument()
    expect(screen.getByText(/^For 3 meals through /)).toBeInTheDocument()
    expect(screen.getByText('0 of 2 checked off')).toBeInTheDocument()
    expect(within(toBuy()).getAllByRole('checkbox')).toHaveLength(2)
    expect(screen.getByText('Pancakes, Bread')).toBeInTheDocument()
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `/api/shopping-list?from=${toDateKey(new Date())}`,
      expect.anything(),
    )
    expect(calls('POST')).toHaveLength(0)
  })

  it('makes a first list from the plan straight away', async () => {
    shown = { body: { planned: 3, changed: false } }

    render(<ShoppingListPage />)

    expect(await screen.findByText('Flour')).toBeInTheDocument()
    expect(calls('POST')).toHaveLength(1)
    expect(JSON.parse(calls('POST')[0][1]?.body as string)).toEqual({
      from: toDateKey(new Date()),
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
    expect(calls('PATCH')[0]).toEqual([
      '/api/shopping-list/items/2',
      expect.objectContaining({ body: JSON.stringify({ checked: true }) }),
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

    await userEvent.click(
      await screen.findByRole('button', { name: 'Plan meals' }),
    )

    expect(screen.getByText('Nothing to shop for yet')).toBeInTheDocument()
    expect(openModal).toHaveBeenCalledWith('GenerateMealsModal', {})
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
      expect(rows(/^Breakfast/)).toEqual(['Flour · 3 cups'])
      // The meal has two dishes, so each thing says which needs it
      expect(group(/^Dinner/).getByText('Bread, Chili')).toBeInTheDocument()
      expect(rows(/^Dinner/)).toEqual([
        'Beef · 1 lbChili',
        'Flour · 1 cupBread',
      ])
    })

    it('groups by dish, A to Z', async () => {
      render(<ShoppingListPage />)

      await groupBy('Dish')

      expect(
        screen
          .getAllByRole('region')
          .map(region => region.querySelector('h2')?.textContent),
      ).toEqual(['Bread', 'Chili', 'Pancakes'])
      expect(rows('Pancakes')).toEqual(['Flour · 3 cups'])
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

  it('says when the list can’t be loaded', async () => {
    shown = { status: 500 }

    render(<ShoppingListPage />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your shopping list couldn’t be loaded.',
    )
  })
})
