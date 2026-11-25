import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { WeekPage } from '../week-page'
import { ModalProvider } from '@/components/modals/modal-provider'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import {
  useLoadPlannedMeals,
  useUpcomingMeals,
} from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import type { PlannedMeal, RecipeSummary } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
  usePathname: () => '/week',
  useRouter: () => ({ replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

// jsdom has no pointer events, which a long press goes by
class TestPointerEvent extends MouseEvent {
  pointerId: number
  pointerType: string
  isPrimary: boolean

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init)
    this.pointerId = init.pointerId ?? 1
    this.pointerType = init.pointerType ?? 'mouse'
    this.isPrimary = init.isPrimary ?? true
  }
}

const recipe = (id: number, title: string): RecipeSummary => ({
  id,
  authorId: 1,
  title,
  tags: [],
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  public: false,
  prepTime: 0,
  cookTime: 0,
  totalTime: 30,
})

const RECIPES = [recipe(1, 'Chili'), recipe(2, 'Cornbread'), recipe(3, 'Tacos')]

// The plan as the server holds it: Monday's dinner, missed, with a side,
// and tonight's chili. It's Wednesday, October 14, 2026, at noon.
let rows: PlannedMeal[] = []
let nextId = 50

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

// The meal plan's API, over the rows it holds, on the household's plan
function serve(url: string, init?: RequestInit) {
  const body = init?.body ? JSON.parse(String(init.body)) : undefined
  const id = Number(/^\/api\/meal-plan\/(\d+)$/.exec(url)?.[1])
  if (init?.method === 'PATCH' && id) {
    rows = rows.map(row =>
      row.id === id ? { ...row, date: body.date, slot: body.slot } : row,
    )
    return json({ meal: rows.find(row => row.id === id), scope: 'household' })
  }
  if (init?.method === 'DELETE' && id) {
    rows = rows.filter(row => row.id !== id)
    return json({}, 204)
  }
  if (init?.method === 'POST') {
    const added = body.meals.map((meal: object) => ({ id: nextId++, ...meal }))
    rows = [...rows, ...added]
    return json({ meals: added, scope: 'household' }, 201)
  }
  if (url === '/api/user') return json({ recipes: RECIPES })
  if (url.startsWith('/api/meal-plan/history?')) return json({ recipes: [] })
  if (url.startsWith('/api/meal-plan?')) {
    const asked = new URL(url, 'http://test').searchParams
    const from = asked.get('from') ?? ''
    const to = asked.get('to') ?? '9999-12-31'
    const meals = rows.filter(row => row.date >= from && row.date <= to)
    return json({ meals, scope: 'household' })
  }
  return Promise.reject(new Error(`Unexpected fetch: ${url}`))
}

// What the plan from today on holds, not cooked, as the home page shows it
function OnThePlan() {
  const meals = useUpcomingMeals()
  return (
    <output aria-label='On the plan'>
      {meals.map(meal => meal.recipe.title).join(', ')}
    </output>
  )
}

function App() {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  return (
    <>
      <WeekPage />
      <OnThePlan />
    </>
  )
}

function renderWeek() {
  return render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <ModalProvider>
          <App />
        </ModalProvider>
      </PlannedMealsProvider>
    </RecipesProvider>,
  )
}

// The layout goes by the screen: the grid on laptops, a day at a time on phones
function screenIs(size: 'phone' | 'laptop') {
  const width = size === 'phone' ? 390 : 1280
  jest.mocked(globalThis.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches:
          query === '(pointer: coarse)'
            ? size === 'phone'
            : width >= Number(/(\d+)rem/.exec(query)?.[1]) * 16,
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }) as never,
  )
}

// A cell of the grid, by its meal and day of the week from Sunday
function cell(meal: string, day: number) {
  const row = screen.getByRole('rowheader', { name: meal }).closest('tr')
  return within(within(row as HTMLElement).getAllByRole('cell')[day])
}

const onThePlan = () => screen.getByRole('status', { name: 'On the plan' })
const sent = (method: string) =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method === method)
    .map(([url, init]) => [url, JSON.parse(String(init?.body ?? '{}'))])

beforeEach(() => {
  nextId = 50
  rows = [
    { id: 1, recipeId: 3, date: '2026-10-12', slot: 'dinner' },
    { id: 2, recipeId: 2, date: '2026-10-12', slot: 'dinner' },
    { id: 3, recipeId: 1, date: '2026-10-14', slot: 'dinner' },
  ]
  localStorage.clear()
  resetHouseholdState()
  forgetPlanScope()
  globalThis.PointerEvent = TestPointerEvent as unknown as typeof PointerEvent
  globalThis.fetch = jest.fn(serve) as never
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  // Only the clock is fake, so a long press takes as long as it does
  jest.useFakeTimers({
    now: new Date(2026, 9, 14, 12),
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  })
})

afterEach(() => {
  jest.useRealTimers()
})

describe('moving and removing a dish from the week', () => {
  it('moves a missed dish onto the plan with a right-click, and Undo puts it back on its day', async () => {
    screenIs('laptop')
    renderWeek()
    await screen.findByRole('rowheader', { name: 'Dinner' })
    const missed = await cell('Dinner', 1).findByRole('link', {
      name: 'Cornbread',
    })
    expect(onThePlan()).toHaveTextContent(/^Chili$/)

    fireEvent.contextMenu(missed)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Move…' }))
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Move dish' }),
    )
    await userEvent.selectOptions(
      dialog.getByRole('combobox', { name: 'Day' }),
      '2026-10-15',
    )
    await userEvent.selectOptions(
      dialog.getByRole('combobox', { name: 'Meal' }),
      'lunch',
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Move' }))

    // Off Monday, and on tomorrow's lunch, on the plan from today on too
    expect(
      await cell('Lunch', 4).findByRole('link', { name: 'Cornbread' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(
      cell('Dinner', 1).queryByRole('link', { name: 'Cornbread' }),
    ).toBeNull()
    expect(cell('Dinner', 1).getByRole('link', { name: 'Tacos' })).toBeVisible()
    expect(onThePlan()).toHaveTextContent('Chili, Cornbread')
    expect(
      screen.getByText('Moved Cornbread to lunch tomorrow.'),
    ).toBeInTheDocument()
    const undo = screen.getByRole('button', { name: 'Undo' })
    await waitFor(() => expect(undo).toHaveFocus())
    // The same meal, moved in place
    expect(rows.find(row => row.id === 2)).toEqual({
      id: 2,
      recipeId: 2,
      date: '2026-10-15',
      slot: 'lunch',
    })

    await userEvent.click(undo)

    const back = await cell('Dinner', 1).findByRole('link', {
      name: 'Cornbread',
    })
    await waitFor(() => expect(back).toHaveFocus())
    expect(
      cell('Lunch', 4).queryByRole('link', { name: 'Cornbread' }),
    ).toBeNull()
    expect(onThePlan()).toHaveTextContent(/^Chili$/)
    expect(rows.find(row => row.id === 2)).toMatchObject({
      date: '2026-10-12',
      slot: 'dinner',
    })
    expect(sent('PATCH')).toEqual([
      [
        '/api/meal-plan/2',
        { date: '2026-10-15', slot: 'lunch', scope: 'household' },
      ],
      [
        '/api/meal-plan/2',
        { date: '2026-10-12', slot: 'dinner', scope: 'household' },
      ],
    ])
    // Nothing was planned anew, which is what the household is told of
    expect(sent('POST')).toEqual([])
  })

  it('takes a dish off with a long press, and Undo puts it back quietly', async () => {
    screenIs('phone')
    renderWeek()
    const today = within(
      await screen.findByRole('region', { name: 'Today, Oct 14' }),
    )
    const chili = await today.findByRole('link', { name: 'Chili' })
    expect(
      screen.getByText(
        'Long-press a dish to move it, remove it or make it the main dish.',
      ),
    ).toBeInTheDocument()

    const finger = {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 80,
      clientY: 300,
    }
    fireEvent.pointerDown(chili, finger)
    await act(() => new Promise(resolve => setTimeout(resolve, 550)))
    fireEvent.pointerUp(chili, finger)
    // The click it ends in doesn't open the recipe
    expect(fireEvent.click(chili, { detail: 1 })).toBe(false)
    expect(
      screen.getByRole('menu', { name: 'Chili · Dinner tonight' }),
    ).toBeInTheDocument()
    // The hint stays while the menu's open, so nothing moves under the
    // finger, and goes once it's been used
    expect(
      screen.getByText(
        'Long-press a dish to move it, remove it or make it the main dish.',
      ),
    ).toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('menuitem', { name: 'Remove from plan' }),
    )
    expect(screen.queryByText(/a dish to move it/)).toBeNull()

    expect(
      await screen.findByText('Removed Chili from dinner tonight.'),
    ).toBeInTheDocument()
    expect(today.queryByRole('link', { name: 'Chili' })).toBeNull()
    expect(onThePlan()).toHaveTextContent(/^$/)

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))

    const back = await today.findByRole('link', { name: 'Chili' })
    await waitFor(() => expect(back).toHaveFocus())
    expect(onThePlan()).toHaveTextContent(/^Chili$/)
    // The same recipe back on the same meal of the same plan, told of to nobody
    expect(sent('POST')).toEqual([
      [
        '/api/meal-plan',
        {
          meals: [{ recipeId: 1, date: '2026-10-14', slot: 'dinner' }],
          quiet: true,
          scope: 'household',
        },
      ],
    ])
    expect(rows).toContainEqual({
      id: 50,
      recipeId: 1,
      date: '2026-10-14',
      slot: 'dinner',
    })
  })
})
