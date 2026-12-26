import { act, render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { ShoppingListPage } from '../shopping-list-page'
import { PANTRY_LIMITS } from '@/constants'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { householdState } from '@/utils/household-fixtures'
import { addDays, toDateKey } from '@/utils/meal-schedule'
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
const needed = (id: number, name: string, key: string): ShoppingListItem => ({
  id,
  key,
  name,
  amount: '1',
  recipes: ['Pilaf'],
  checked: false,
  custom: false,
  uses: {
    meals: [
      { date: TOMORROW, slot: 'dinner' as const, amount: '1', dishes: [] },
    ],
    dishes: [{ recipeId: 1, title: 'Pilaf', amount: '1', meals: 1 }],
  },
})

const stateOf = (...items: ShoppingListItem[]): ShoppingListState => ({
  list: { firstDay: TODAY, lastDay: TOMORROW, meals: 1, items },
  planned: 1,
  changed: false,
})

// The lists and the pantry as the API keeps them
let lists: Record<PlanScopeName, ShoppingListState>
let pantry: PantryItem[]
let nextId: number
// What the API answers an add to the pantry with instead, as when it's full
let refusal: { status: number; message: string } | undefined

const json = (data: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(data),
  })

const body = (init?: RequestInit) => JSON.parse(String(init?.body ?? '{}'))

// The pantry, as the API answers and adds to it
function pantryAnswer(init?: RequestInit) {
  if (init?.method !== 'POST') {
    return json({ items: pantry, scope: 'household' })
  }
  if (refusal) return json({ message: refusal.message }, refusal.status)
  const { names, seenOn } = body(init)
  // As the API takes only so many at once
  if (names.length > PANTRY_LIMITS.perAdd) {
    return json(
      { message: 'Write what to add, up to 80 characters each.' },
      400,
    )
  }
  const added = names.map((name: string) => {
    nextId += 1
    return { id: nextId, name, key: name.toLowerCase(), seenOn }
  })
  pantry = [...pantry, ...added]
  return json(
    { items: pantry, scope: 'household', added: names, already: [] },
    201,
  )
}

// Checks a line off, or back on, as the API does
function check(url: string, init: RequestInit) {
  const { scope, checked } = body(init)
  const id = Number(url.split('/').at(-1))
  const items = (lists[scope as PlanScopeName].list?.items ?? []).map(item =>
    item.id === id ? { ...item, checked } : item,
  )
  lists[scope as PlanScopeName] = stateOf(...items)
  return json({}, 204)
}

function answer(url: string, init?: RequestInit) {
  if (url === '/api/household') return json(IN_A_HOUSEHOLD)
  if (url.startsWith('/api/pantry')) return pantryAnswer(init)
  if (init?.method === 'PATCH') return check(url, init)
  const { searchParams } = new URL(url, 'http://localhost')
  const scope = searchParams.get('scope') === 'me' ? 'me' : 'household'
  return json({ ...lists[scope], scope })
}

// Checks a line off the list, by its name
const tick = (user: UserEvent, name: string) =>
  user.click(screen.getByRole('checkbox', { name: new RegExp(`^${name}`) }))

const fetched = () => jest.mocked(globalThis.fetch).mock.calls

// What was sent to be put in the pantry
const putInPantry = () =>
  fetched()
    .filter(([url, init]) => url === '/api/pantry/items' && init?.method)
    .map(([, init]) => body(init))

// How many times the pantry was loaded
const pantryLoads = () =>
  fetched().filter(([url]) => String(url).startsWith('/api/pantry?')).length

const card = () => screen.queryByRole('region', { name: 'Home from the shop?' })
// One of the card's buttons
const onCard = (name: string) =>
  within(screen.getByRole('region', { name: 'Home from the shop?' })).getByRole(
    'button',
    { name },
  )
const panel = () => screen.getByRole('dialog', { name: 'Put in your pantry' })

// The panel's rows, and whether each is ticked
const rows = () =>
  within(panel())
    .getAllByRole<HTMLInputElement>('checkbox')
    .map(box => [box.closest('label')?.textContent, box.checked])

// The page hidden, as when the person leaves it, and back in view quietly
async function hidePage() {
  const hidden = jest
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden')
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
  hidden.mockRestore()
}

beforeEach(() => {
  localStorage.clear()
  resetHouseholdState()
  forgetPlanScope()
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  lists = {
    household: stateOf(
      needed(1, 'Eggs', 'egg'),
      needed(2, 'Rice', 'rice'),
      needed(3, 'Basil', 'basil'),
      needed(4, 'Chicken thighs', 'chicken thigh'),
    ),
    me: { planned: 0, changed: false },
  }
  pantry = [{ id: 9, name: 'Eggs', key: 'egg', seenOn: '2026-12-01' }]
  nextId = 100
  refusal = undefined
  globalThis.fetch = jest.fn(answer) as never
})

describe('putting what was bought in the pantry', () => {
  it('offers what’s ticked, and puts in what’s ticked in the panel by the list’s names, seen today', async () => {
    const user = userEvent.setup()
    render(<ShoppingListPage />)
    await screen.findByRole('heading', { name: 'At home (1)' })
    expect(card()).toBeNull()
    await tick(user, 'Rice')
    await tick(user, 'Basil')
    await tick(user, 'Chicken thighs')

    // Everything's checked off or at home, so that says it too
    expect(screen.getByText('You’ve got everything on the list.')).toBeVisible()
    expect(
      screen.getAllByRole('button', { name: 'Put in pantry' }),
    ).toHaveLength(2)
    // The page is left, and the checks are caught up with
    await hidePage()

    await user.click(onCard('Put in pantry'))
    expect(panel()).toHaveFocus()
    expect(rows()).toEqual([
      ['Basil', false],
      ['Chicken thighs', false],
      ['Rice', false],
    ])
    expect(
      within(panel()).getByRole('button', { name: 'Add to pantry' }),
    ).toBeDisabled()

    await user.click(within(panel()).getByRole('checkbox', { name: 'Rice' }))
    await user.click(within(panel()).getByRole('checkbox', { name: 'Basil' }))
    await user.click(
      within(panel()).getByRole('button', { name: 'Add 2 to pantry' }),
    )

    const said = await screen.findByText('Added basil and rice to your pantry.')
    // Said in a status line, where the card was, wrapping a name with no
    // space, as a link
    expect(said).toHaveFocus()
    expect(said.closest('[role="status"]')).not.toBeNull()
    expect(said).toHaveClass('wrap-anywhere')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(card()).toBeNull()
    expect(screen.queryByRole('button', { name: 'Put in pantry' })).toBeNull()
    expect(putInPantry()).toEqual([{ names: ['Basil', 'Rice'], seenOn: TODAY }])

    // The pantry loads again with the lists once that's settled
    const loads = pantryLoads()
    await hidePage()
    expect(pantryLoads()).toBe(loads + 1)
  })

  it('hides the card on Not now until something else is ticked, but not on Cancel', async () => {
    const user = userEvent.setup()
    render(<ShoppingListPage />)
    await screen.findByRole('heading', { name: 'At home (1)' })

    await tick(user, 'Rice')
    const putIn = onCard('Put in pantry')
    await user.click(putIn)
    await user.click(within(panel()).getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(putIn).toHaveFocus()

    await user.click(onCard('Not now'))

    expect(card()).toBeNull()
    // What's checked off is just above where it was
    expect(
      screen.getByRole('button', { name: 'Checked off (1)' }),
    ).toHaveFocus()

    await tick(user, 'Basil')
    await user.click(onCard('Put in pantry'))

    // Everything ticked that the pantry doesn't have, offered before or not
    expect(rows()).toEqual([
      ['Basil', false],
      ['Rice', false],
    ])
    await user.click(within(panel()).getByRole('button', { name: 'Tick all' }))
    expect(rows()).toEqual([
      ['Basil', true],
      ['Rice', true],
    ])
    await user.click(
      within(panel()).getByRole('button', { name: 'Untick all' }),
    )
    expect(rows()).toEqual([
      ['Basil', false],
      ['Rice', false],
    ])
  })

  it('offers again what was offered once it’s ticked again, as on next week’s list', async () => {
    const user = userEvent.setup()
    render(<ShoppingListPage />)
    await screen.findByRole('heading', { name: 'At home (1)' })
    await tick(user, 'Rice')
    await user.click(onCard('Not now'))

    await user.click(screen.getByRole('button', { name: 'Checked off (1)' }))
    await tick(user, 'Rice')
    expect(card()).toBeNull()
    await tick(user, 'Rice')

    expect(card()).toBeVisible()
  })

  it('keeps the panel open with its ticks when they can’t be added, saying why', async () => {
    const message =
      'Your pantry has room for 1 more. Add fewer, or take some out.'
    refusal = { status: 422, message }
    const user = userEvent.setup()
    render(<ShoppingListPage />)
    await screen.findByRole('heading', { name: 'At home (1)' })
    await tick(user, 'Rice')
    await tick(user, 'Basil')
    await user.click(onCard('Put in pantry'))

    await user.click(within(panel()).getByRole('button', { name: 'Tick all' }))
    await user.click(
      within(panel()).getByRole('button', { name: 'Add 2 to pantry' }),
    )

    const alert = await within(panel()).findByRole('alert')
    expect(alert).toHaveTextContent(message)
    // Beside Add, in sight wherever the list is scrolled
    expect(
      within(panel()).getByRole('button', { name: 'Add 2 to pantry' })
        .parentElement,
    ).toContainElement(alert)
    expect(rows()).toEqual([
      ['Basil', true],
      ['Rice', true],
    ])
    expect(card()).toBeVisible()
  })

  it('puts in a big shop in turns, as the pantry takes only so many at once', async () => {
    const names = Array.from({ length: 51 }, (_, at) => `Spice ${at + 1}`)
    lists.household = stateOf(
      ...names.map((name, at) => ({
        ...needed(at + 1, name, name.toLowerCase()),
        checked: true,
      })),
    )
    const user = userEvent.setup()
    render(<ShoppingListPage />)
    await screen.findByRole('region', { name: 'Home from the shop?' })

    await user.click(onCard('Put in pantry'))
    await user.click(within(panel()).getByRole('button', { name: 'Tick all' }))
    await user.click(
      within(panel()).getByRole('button', { name: 'Add 51 to pantry' }),
    )

    expect(
      await screen.findByText('Added 51 things to your pantry.'),
    ).toBeVisible()
    const sent = putInPantry().map(added => added.names)
    expect(sent.map(turn => turn.length)).toEqual([50, 1])
    expect(sent.flat().toSorted((a, b) => a.localeCompare(b))).toEqual(
      names.toSorted((a, b) => a.localeCompare(b)),
    )
  })

  it('offers nothing while the pantry is empty', async () => {
    pantry = []
    const user = userEvent.setup()
    render(<ShoppingListPage />)
    await screen.findByRole('list', { name: 'To buy' })

    for (const name of ['Basil', 'Chicken thighs', 'Eggs', 'Rice']) {
      await tick(user, name)
    }

    expect(screen.getByText('You’ve got everything on the list.')).toBeVisible()
    expect(card()).toBeNull()
    expect(screen.queryByRole('button', { name: 'Put in pantry' })).toBeNull()
  })
})
