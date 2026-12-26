import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { ShoppingListPage } from '../shopping-list-page'
import { OfflineBanner } from '@/components/offline-banner'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { useSendWaitingChanges } from '@/hooks/use-send-waiting-changes'
import { watchConnection } from '@/utils/connectivity-store'
import { householdState } from '@/utils/household-fixtures'
import { addDays, toDateKey } from '@/utils/meal-schedule'
import { clearOutbox } from '@/utils/shopping-list-outbox/outbox'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { ShoppingListItem, ShoppingListState } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
  usePathname: () => '/shopping-list',
}))

const TODAY = toDateKey(new Date())
const TOMORROW = addDays(TODAY, 1)

const item = (id: number, name: string, custom = false): ShoppingListItem => ({
  id,
  key: name.toLowerCase(),
  name,
  amount: '',
  recipes: custom ? [] : ['Soup'],
  checked: false,
  custom,
  uses: { meals: [], dishes: [] },
})

const stateOf = (...items: ShoppingListItem[]): ShoppingListState => ({
  list: { firstDay: TODAY, lastDay: TOMORROW, meals: 1, items },
  planned: 1,
  changed: false,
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

// The lists as the API keeps them, and whether it can be reached
let lists: Record<PlanScopeName, ShoppingListState>
let reachable: boolean
let nextId: number
// The changes the API was sent, as "PATCH me 21"
let received: string[]

const json = (data: unknown, status = 200) =>
  Promise.resolve({ ok: status < 400, status, json: async () => data })

// A change to a plan's list, as the API makes it, or 404 for what's gone
function change(url: string, method: string, sent: Record<string, unknown>) {
  const scope = sent.scope as PlanScopeName
  const id = Number(url.split('/').at(-1))
  const items = lists[scope].list?.items ?? []
  received.push(`${method} ${scope} ${method === 'POST' ? sent.names : id}`)
  if (method === 'POST') {
    const names = sent.names as string[]
    const more = names.map(name =>
      item((nextId += 1), name[0].toUpperCase() + name.slice(1), true),
    )
    lists[scope] = stateOf(...items, ...more)
    return json({ list: lists[scope].list, scope }, 201)
  }
  if (!items.some(other => other.id === id)) return json({}, 404)
  lists[scope] = stateOf(
    ...(method === 'PATCH'
      ? items.map(line =>
          line.id === id ? { ...line, checked: Boolean(sent.checked) } : line,
        )
      : items.filter(line => line.id !== id)),
  )
  return json({}, 204)
}

function answer(url: string, init?: RequestInit) {
  if (!reachable) return Promise.reject(new TypeError('Failed to fetch'))
  if (url === '/api/household') return json(IN_A_HOUSEHOLD)
  // The pantry the lists load with, which has nothing
  if (url.startsWith('/api/pantry')) {
    return json({ items: [], scope: 'household' })
  }
  if (init?.method) {
    return change(url, init.method, JSON.parse(String(init.body)))
  }
  const scope = url.endsWith('scope=me') ? 'me' : 'household'
  return json({ ...lists[scope], scope })
}

// The app: its banner, the list's page, and sending what's waiting
function App() {
  useSendWaitingChanges(7)
  return (
    <>
      <OfflineBanner />
      <ShoppingListPage />
    </>
  )
}

let online: boolean
let stopWatching: VoidFunction

// The connection going, as far as the browser can tell, or coming back
function connection(state: 'lost' | 'back') {
  reachable = state === 'back'
  if (state === 'lost') return
  online = true
  act(() => {
    globalThis.dispatchEvent(new Event('online'))
  })
}

const banner = () => screen.getAllByRole('status')[0]
const row = (name: RegExp) =>
  screen.getByRole('checkbox', { name }).closest('li') as HTMLElement

beforeEach(async () => {
  await clearOutbox()
  localStorage.clear()
  resetHouseholdState()
  forgetPlanScope()
  jest.mocked(useSession).mockReturnValue({
    status: 'authenticated',
    data: { user: { id: 7 } },
  } as never)
  online = true
  jest.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online)
  reachable = true
  nextId = 100
  received = []
  lists = {
    household: stateOf(item(1, 'Onions'), item(2, 'Milk', true)),
    me: stateOf(item(21, 'Eggs')),
  }
  globalThis.fetch = jest.fn(answer) as never
  stopWatching = watchConnection()
})

afterEach(() => {
  stopWatching()
  jest.restoreAllMocks()
})

describe('the shopping list, offline', () => {
  it('keeps checks and adds made without a connection, showing them waiting, and sends them in turn once it’s back', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(await screen.findByText('For The Smiths and you')).toBeVisible()

    // The signal goes in the shop: the check can't be sent, so it's kept
    connection('lost')
    await user.click(screen.getByRole('checkbox', { name: /^Eggs/ }))
    await user.click(screen.getByRole('button', { name: 'Checked off (1)' }))
    expect(within(row(/^Eggs/)).getByText('Waiting to sync')).toBeVisible()
    expect(banner()).toHaveTextContent(
      'You’re offline. Showing what was saved on this device. 1 change waiting to sync.',
    )

    // Added to the household's list, it shows as it'll be added, waiting
    await user.type(
      screen.getByRole('textbox', { name: 'Add to the list' }),
      'bread{Enter}',
    )
    expect(
      await screen.findByText('Bread will be added once you’re connected.'),
    ).toBeVisible()
    const bread = screen.getByRole('checkbox', { name: /^Bread/ })
    expect(bread).toBeDisabled()
    const removeBread = screen.getByRole('button', { name: 'Remove Bread' })
    expect(removeBread).toBeDisabled()
    expect(removeBread).toHaveAccessibleDescription('Waiting to sync')
    expect(banner()).toHaveTextContent('2 changes waiting to sync.')
    expect(screen.queryByRole('alert')).toBeNull()

    // Back online, they're sent in the order they were made, each to its
    // own list, and the lists show what the server has
    connection('back')
    await waitFor(() =>
      expect(banner()).toHaveTextContent('All changes synced.'),
    )
    expect(received).toEqual(['PATCH me 21', 'POST household bread'])
    expect(screen.queryByText('Waiting to sync')).toBeNull()
    expect(screen.getByRole('checkbox', { name: /^Bread/ })).toBeEnabled()
    expect(screen.getByRole('checkbox', { name: /^Eggs/ })).toBeChecked()
  })

  it('says a change that can’t be applied, as the list changed meanwhile, was dropped', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText('For The Smiths and you')

    connection('lost')
    await user.click(screen.getByRole('button', { name: 'Remove Milk' }))
    expect(screen.queryByRole('checkbox', { name: /^Milk/ })).toBeNull()
    // Someone else took it off on another device meanwhile
    lists.household = stateOf(item(1, 'Onions'))

    connection('back')

    await waitFor(() =>
      expect(banner()).toHaveTextContent(
        '1 change couldn’t be applied, as the list changed meanwhile.',
      ),
    )
    expect(received).toEqual(['DELETE household 2'])
  })
})
