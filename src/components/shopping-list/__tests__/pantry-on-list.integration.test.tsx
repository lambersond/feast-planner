import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { ShoppingListPage } from '../shopping-list-page'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { householdState } from '@/utils/household-fixtures'
import { addDays, shortWeekday, toDateKey } from '@/utils/meal-schedule'
import type { PlanScopeName } from '@/schemas/household-schema'
import type {
  PantryItem,
  ShoppingListItem,
  ShoppingListState,
} from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({ redirect: jest.fn() }))

const TODAY = toDateKey(new Date())
const TOMORROW = addDays(TODAY, 1)
const YESTERDAY = addDays(TODAY, -1)
// The day something in the pantry was last said to be there
const SEEN = '2026-12-01'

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

// What a dish planned for tomorrow's dinner needs, with the server's key
const needed = (
  id: number,
  name: string,
  key: string,
  amount: string,
  dish: string,
): ShoppingListItem => ({
  id,
  key,
  name,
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

const EGGS = needed(1, 'Eggs', 'egg', '3', 'Shakshuka')
const RICE = needed(3, 'Rice', 'rice', '1 cup', 'Pilaf')

const stateOf = (...items: ShoppingListItem[]): ShoppingListState => ({
  list: { firstDay: TODAY, lastDay: TOMORROW, meals: 1, items },
  planned: 1,
  changed: false,
})

const stored = (id: number, name: string, key: string): PantryItem => ({
  id,
  name,
  key,
  seenOn: SEEN,
})

// The lists and the pantry as the API keeps them, and what was taken out
let lists: Record<PlanScopeName, ShoppingListState>
let pantry: PantryItem[]
let takenOut: PantryItem[]
let nextId: number
// What the API answers the pantry with instead, as when it fails
let refused: { method: string; status: number } | undefined

const json = (data: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(data),
  })

const body = (init?: RequestInit) => JSON.parse(String(init?.body ?? '{}'))

// The pantry, as the API answers and changes it. What's put back is keyed
// as it was, as Undo only puts back what was there. An add answers without
// the meals that used each thing, as only loading the pantry says.
function pantryAnswer(url: string, init?: RequestInit) {
  const method = init?.method ?? 'GET'
  if (refused?.method === method) return json({}, refused.status)
  if (method === 'DELETE') {
    const id = Number(url.split('/').at(-1))
    takenOut = [...takenOut, ...pantry.filter(item => item.id === id)]
    pantry = pantry.filter(item => item.id !== id)
    return json({}, 204)
  }
  // Still have, which marks things seen today
  if (method === 'PATCH') {
    const { ids, today } = body(init)
    pantry = pantry.map(item =>
      ids.includes(item.id)
        ? { ...item, seenOn: today, usedIn: undefined }
        : item,
    )
    return json({}, 204)
  }
  if (method === 'POST') {
    const { names, seenOn } = body(init)
    const added = names.map((name: string) => {
      nextId += 1
      const { key, match } = takenOut.find(item => item.name === name) ?? {}
      return { ...stored(nextId, name, key ?? ''), match, seenOn }
    })
    pantry = [...pantry, ...added]
    const items = pantry.map(item => ({ ...item, usedIn: undefined }))
    return json({ items, scope: 'household', added: names }, 201)
  }
  return json({ items: pantry, scope: 'household' })
}

function answer(url: string, init?: RequestInit) {
  if (url === '/api/household') return json(IN_A_HOUSEHOLD)
  if (url.startsWith('/api/pantry')) return pantryAnswer(url, init)
  const { searchParams } = new URL(url, 'http://localhost')
  const scope = searchParams.get('scope') === 'me' ? 'me' : 'household'
  return json({ ...lists[scope], scope })
}

// The changes sent to the pantry, with what each carried
const changes = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method)
    .map(([url, init]) => [init?.method, url, init?.body && body(init)])

const texts = (list: HTMLElement) =>
  within(list)
    .getAllByRole('listitem')
    .map(row => row.textContent)

const toBuyRows = () => texts(screen.getByRole('list', { name: 'To buy' }))
const atHome = () => screen.getByRole('region', { name: /^At home/ })
const atHomeRows = () => texts(atHome())
const buyIt = (name: string) =>
  screen.getByRole('button', {
    name: `Buy it: ${name}, move it to To buy and take it out of your pantry`,
  })

beforeEach(() => {
  localStorage.clear()
  resetHouseholdState()
  forgetPlanScope()
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  lists = {
    household: stateOf(
      EGGS,
      needed(2, 'Olive oil', 'olive oil', '2 tbsp', 'Shakshuka'),
      RICE,
    ),
    me: stateOf(needed(21, 'Olive oil', 'olive oil', '1 tbsp', 'Minestrone')),
  }
  pantry = [stored(7, 'Eggs', 'egg'), stored(8, 'Olive oil', 'olive oil')]
  takenOut = []
  nextId = 100
  refused = undefined
  globalThis.fetch = jest.fn(answer) as never
})

describe('the pantry on the shopping list', () => {
  it('leaves off what the pantry has, once for both lists, under At home, what’s past its expiry date first, saying so', async () => {
    pantry = [
      stored(7, 'Eggs', 'egg'),
      { ...stored(8, 'Olive oil', 'olive oil'), expiresOn: YESTERDAY },
    ]
    render(<ShoppingListPage />)

    expect(
      await screen.findByRole('heading', { name: 'At home (2)' }),
    ).toBeVisible()
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `/api/pantry?today=${TODAY}`,
      expect.anything(),
    )
    expect(toBuyRows()).toEqual(['Rice, 1 cupPilaf'])
    expect(atHomeRows()).toEqual([
      'Olive oil, 2 tbsp, Just you: 1 tbspShakshuka, MinestroneExpired yesterdayBuy it',
      'Eggs, 3ShakshukaBuy it',
    ])
    // Only what's to buy is counted
    expect(screen.getByText('0 of 1 checked off')).toBeVisible()
    expect(
      screen.getByText('2 things are left off because they’re in your pantry.'),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Check them' })).toHaveAttribute(
      'href',
      `#${atHome().id}`,
    )
    expect(screen.getByRole('link', { name: 'Your pantry' })).toHaveAttribute(
      'href',
      '/pantry',
    )
  })

  it('moves what Buy it takes out of the pantry to To buy, and Undo puts it back as it was', async () => {
    // An expiry date well off, so the rows keep their order
    const expiresOn = addDays(TODAY, 30)
    pantry = [
      { ...stored(7, 'Eggs', 'egg'), always: true, storedOn: SEEN, expiresOn },
      {
        ...stored(8, 'Olive oil', 'olive oil'),
        usedIn: [{ title: 'Minestrone', day: addDays(TODAY, -1) }],
      },
    ]
    const user = userEvent.setup()
    render(<ShoppingListPage />)

    await user.click(
      await screen.findByRole('button', { name: /^Buy it: Eggs,/ }),
    )

    // Moved straight away, with focus on the next row's Buy it, or here,
    // after the last, the one before
    expect(toBuyRows()).toEqual(['Eggs, 3Shakshuka', 'Rice, 1 cupPilaf'])
    expect(atHomeRows()).toHaveLength(1)
    expect(buyIt('Olive oil')).toHaveFocus()
    expect(
      await screen.findByText('Eggs is on To buy and out of your pantry.'),
    ).toBeVisible()
    // Kept in sight at the bottom of the screen, wherever the row was
    const undo = screen.getByRole('button', { name: 'Undo' })
    expect(undo.closest('.sticky')).toBeInTheDocument()

    await user.click(undo)

    expect(
      await screen.findByRole('heading', { name: 'At home (2)' }),
    ).toBeVisible()
    expect(buyIt('Eggs')).toHaveFocus()
    expect(toBuyRows()).toEqual(['Rice, 1 cupPilaf'])
    // What meals used still says so, though Undo's answer doesn't
    expect(screen.getByText(/^Used in Minestrone on /)).toBeVisible()
    expect(changes()).toEqual([
      ['DELETE', '/api/pantry/items/7', undefined],
      [
        'POST',
        '/api/pantry/items',
        {
          names: ['Eggs'],
          seenOn: SEEN,
          always: true,
          storedOn: SEEN,
          expiresOn,
        },
      ],
    ])
  })

  // As a pantry from before matches came can have both
  it('takes out every thing of the row with Buy it, and Undo puts each back as it was', async () => {
    const salt = { storedOn: SEEN, match: 'salt' }
    lists = {
      household: stateOf({
        ...needed(4, 'Kosher salt', 'kosher salt', '1 tsp', 'Pilaf'),
        match: 'salt',
      }),
      me: stateOf(),
    }
    pantry = [
      { ...stored(7, 'Kosher salt', 'kosher salt'), ...salt },
      { ...stored(8, 'Salt', 'salt'), ...salt, always: true },
    ]
    const user = userEvent.setup()
    render(<ShoppingListPage />)

    await user.click(
      await screen.findByRole('button', { name: /^Buy it: Kosher salt,/ }),
    )
    await user.click(screen.getByRole('button', { name: 'Undo' }))

    expect(
      await screen.findByRole('heading', { name: 'At home (1)' }),
    ).toBeVisible()
    expect(buyIt('Kosher salt')).toHaveFocus()
    expect(changes()).toEqual([
      ['DELETE', '/api/pantry/items/7', undefined],
      ['DELETE', '/api/pantry/items/8', undefined],
      [
        'POST',
        '/api/pantry/items',
        { names: ['Kosher salt'], seenOn: SEEN, storedOn: SEEN },
      ],
      [
        'POST',
        '/api/pantry/items',
        { names: ['Salt'], seenOn: SEEN, always: true, storedOn: SEEN },
      ],
    ])
  })

  it('says what meals used, and Still have says the pantry still has it, with focus staying on the row', async () => {
    const yesterday = addDays(TODAY, -1)
    pantry = [
      stored(7, 'Eggs', 'egg'),
      {
        ...stored(8, 'Olive oil', 'olive oil'),
        usedIn: [{ title: 'Minestrone', day: yesterday }],
      },
    ]
    const note = `Used in Minestrone on ${shortWeekday(yesterday)}`
    const user = userEvent.setup()
    render(<ShoppingListPage />)

    expect(await screen.findByText(note)).toBeVisible()

    await user.click(
      screen.getByRole('button', { name: 'Still have: Olive oil' }),
    )

    // The note goes at once
    expect(screen.queryByText(note)).toBeNull()
    expect(buyIt('Olive oil')).toHaveFocus()
    expect(changes()).toEqual([
      ['PATCH', '/api/pantry/items', { ids: [8], today: TODAY }],
    ])
  })

  it('keeps out what Buy it takes out while Undo is being saved', async () => {
    let answerUndo: VoidFunction | undefined
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') return answer(url, init)
      // The pantry as Undo left it, before Olive oil is taken out
      const putBack = answer(url, init)
      return new Promise(resolve => {
        answerUndo = () => resolve(putBack)
      })
    }) as never
    const user = userEvent.setup()
    render(<ShoppingListPage />)

    await user.click(
      await screen.findByRole('button', { name: /^Buy it: Eggs,/ }),
    )
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await user.click(buyIt('Olive oil'))
    await act(async () => answerUndo?.())

    expect(atHomeRows()).toEqual(['Eggs, 3ShakshukaBuy it'])
    expect(toBuyRows()).toEqual([
      'Olive oil, 2 tbspShakshuka',
      'Olive oil, 1 tbsp, Just youMinestrone',
      'Rice, 1 cupPilaf',
    ])
  })

  // As when the tab comes back into view just before a tap
  it.each([
    [
      'Buy it',
      'Buy it: Olive oil, move it to To buy and take it out of your pantry',
      1,
    ],
    ['Still have', 'Still have: Olive oil', 2],
  ])(
    'keeps what %s changed when lists that started loading before it load',
    async (_, button, rowsLeft) => {
      pantry = [
        stored(7, 'Eggs', 'egg'),
        {
          ...stored(8, 'Olive oil', 'olive oil'),
          usedIn: [{ title: 'Minestrone', day: addDays(TODAY, -1) }],
        },
      ]
      let holding = false
      let release: VoidFunction | undefined
      globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
        // The pantry is read now, but answered later
        const answered = answer(url, init)
        if (!holding || !url.startsWith('/api/pantry?')) return answered
        return new Promise(resolve => {
          release = () => resolve(answered)
        })
      }) as never
      const user = userEvent.setup()
      render(<ShoppingListPage />)
      await screen.findByRole('heading', { name: 'At home (2)' })

      holding = true
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      holding = false
      await user.click(screen.getByRole('button', { name: button }))
      await act(async () => release?.())

      expect(atHomeRows()).toHaveLength(rowsLeft)
      expect(screen.queryByText(/^Used in Minestrone/)).toBeNull()
    },
  )

  it('says when everything’s in the pantry, and moves focus to the line on To buy once the last is bought', async () => {
    lists = { household: stateOf(EGGS), me: stateOf() }
    const user = userEvent.setup()
    render(<ShoppingListPage />)

    expect(
      await screen.findByText('Everything this list needs is in your pantry.'),
    ).toBeVisible()
    await user.click(buyIt('Eggs'))

    expect(screen.getByRole('checkbox', { name: /^Eggs/ })).toHaveFocus()
    expect(screen.queryByRole('region', { name: /^At home/ })).toBeNull()
    expect(
      screen.queryByText('Everything this list needs is in your pantry.'),
    ).toBeNull()
  })

  // Offline, nothing's sent, so the row doesn't go and come back
  it.each([
    ['when it can’t be saved', true, 'That couldn’t be saved. Try again.', 1],
    [
      'offline, where the list can still have it',
      false,
      'You’re offline. Try again once you’re connected. You can still add it to the list above.',
      0,
    ],
  ])(
    'keeps what Buy it would take out at home, saying why, %s',
    async (_, online, said, sent) => {
      const user = userEvent.setup()
      render(<ShoppingListPage />)
      await screen.findByRole('heading', { name: 'At home (2)' })
      refused = { method: 'DELETE', status: 500 }
      jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(online)

      try {
        await user.click(buyIt('Eggs'))

        expect(await screen.findByRole('alert')).toHaveTextContent(said)
        expect(
          changes().filter(([method]) => method === 'DELETE'),
        ).toHaveLength(sent)
        expect(atHomeRows()).toHaveLength(2)
        expect(toBuyRows()).toEqual(['Rice, 1 cupPilaf'])
        expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
      } finally {
        jest.restoreAllMocks()
      }
    },
  )

  it('leaves nothing off when the pantry can’t be loaded, saying so', async () => {
    refused = { method: 'GET', status: 500 }
    render(<ShoppingListPage />)

    expect(
      await screen.findByText(
        'Your pantry couldn’t be loaded, so nothing is left off.',
      ),
    ).toBeVisible()
    expect(toBuyRows()).toEqual([
      'Eggs, 3Shakshuka',
      'Olive oil, 2 tbspShakshuka',
      'Olive oil, 1 tbsp, Just youMinestrone',
      'Rice, 1 cupPilaf',
    ])
    expect(screen.queryByRole('region', { name: /^At home/ })).toBeNull()
  })
})
