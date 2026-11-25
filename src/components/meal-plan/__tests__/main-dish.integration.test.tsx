import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { MealPage } from '../meal-page'
import { UpcomingMeals } from '../upcoming-meals'
import { WeekPage } from '../week'
import { ModalProvider } from '@/components/modals/modal-provider'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { useLoadPlannedMeals } from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import { householdState } from '@/utils/household-fixtures'
import type {
  MealView,
  PlannedMeal,
  RecipeDetail,
  RecipeSummary,
} from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
  usePathname: () => '/',
  useRouter: () => ({ replace: jest.fn(), refresh: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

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

const RECIPES = [recipe(1, 'Cornbread'), recipe(2, 'Chili'), recipe(3, 'Slaw')]

const HOUSEHOLD = householdState({
  household: {
    id: 7,
    name: 'Home',
    displayName: 'Home',
    members: [],
    invites: [],
    youOwn: false,
    full: false,
  },
})

// The household's plan as the server holds it: tonight's dinner, the
// cornbread planned first, then the chili and the slaw. It's Wednesday,
// November 25, 2026, at noon.
let rows: PlannedMeal[] = []

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

// The server lists a meal's dishes main first, then as planned
const listed = (meals: PlannedMeal[]) =>
  meals.toSorted(
    (a, b) => Number(Boolean(b.main)) - Number(Boolean(a.main)) || a.id - b.id,
  )

// The meal plan's API, over the rows it holds, for a household member
function serve(url: string, init?: RequestInit) {
  const id = Number(/^\/api\/meal-plan\/(\d+)$/.exec(url)?.[1])
  if (init?.method === 'PATCH' && id) {
    const { main } = JSON.parse(String(init.body))
    // Only making a dish its meal's main dish is asked for here
    rows = rows.map(row => ({ ...row, main: main && row.id === id }))
    return json({ meal: rows.find(row => row.id === id), scope: 'household' })
  }
  if (url === '/api/user') return json({ recipes: RECIPES })
  if (url === '/api/household') return json(HOUSEHOLD)
  if (url.startsWith('/api/meal-plan/history?')) return json({ recipes: [] })
  if (url.startsWith('/api/meal-plan?')) {
    const asked = new URL(url, 'http://test').searchParams
    const from = asked.get('from') ?? ''
    const to = asked.get('to') ?? '9999-12-31'
    const meals = rows.filter(row => row.date >= from && row.date <= to)
    return json({ meals: listed(meals), scope: 'household' })
  }
  return Promise.reject(new Error(`Unexpected fetch: ${url}`))
}

// Tonight's dinner as its page has it from the server, each dish's recipe
// in full
const tonight = (): MealView => ({
  scope: 'household',
  justYou: false,
  dishes: listed(rows).map(row => {
    const { title } = RECIPES[row.recipeId - 1]
    const detail: RecipeDetail = {
      ...RECIPES[row.recipeId - 1],
      description: '',
      servings: 4,
      calories: 0,
      ingredients: [],
      steps: [],
      editAs: 'maker',
    }
    return { ...row, title, recipe: detail }
  }),
})

type Page = 'home' | 'week' | 'meal'

function App({ page }: Readonly<{ page: Page }>) {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  if (page === 'meal') {
    return (
      <MealPage
        time={{ date: '2026-11-25', slot: 'dinner' }}
        meal={tonight()}
        dishId={3}
        from='plan'
      />
    )
  }
  return page === 'home' ? <UpcomingMeals /> : <WeekPage />
}

// The app on one page, which another can replace, as moving between them
const at = (page: Page) => (
  <RecipesProvider>
    <PlannedMealsProvider>
      <ModalProvider>
        <App page={page} />
      </ModalProvider>
    </PlannedMealsProvider>
  </RecipesProvider>
)

// On a laptop, where the week is a grid
function onALaptop() {
  jest.mocked(globalThis.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches:
          query !== '(pointer: coarse)' &&
          1280 >= Number(/(\d+)rem/.exec(query)?.[1]) * 16,
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }) as never,
  )
}

const upNext = async () =>
  within(await screen.findByRole('region', { name: 'Up next' }))

beforeEach(() => {
  rows = [
    { id: 1, recipeId: 1, date: '2026-11-25', slot: 'dinner' },
    { id: 2, recipeId: 2, date: '2026-11-25', slot: 'dinner' },
    { id: 3, recipeId: 3, date: '2026-11-25', slot: 'dinner' },
  ]
  localStorage.clear()
  resetHouseholdState()
  forgetPlanScope()
  onALaptop()
  globalThis.fetch = jest.fn(serve) as never
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  jest.useFakeTimers({
    now: new Date(2026, 10, 25, 12),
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

describe('choosing a meal’s main dish', () => {
  it('makes the chili main from the week, which Up next then leads with', async () => {
    const { rerender } = render(at('home'))

    // Planned first, so the main dish
    const before = await upNext()
    expect(before.getByRole('heading', { name: 'Cornbread' })).toBeVisible()
    expect(before.getByText(/^with/)).toHaveTextContent('with Chili and Slaw')

    rerender(at('week'))
    const dinner = screen.getByRole('rowheader', { name: 'Dinner' })
    const tonight = within(
      within(dinner.closest('tr') as HTMLElement).getAllByRole('cell')[3],
    )
    fireEvent.contextMenu(tonight.getByRole('link', { name: 'Chili' }))
    await userEvent.click(
      screen.getByRole('menuitem', { name: 'Make main dish' }),
    )

    expect(
      jest
        .mocked(globalThis.fetch)
        .mock.calls.filter(([, init]) => init?.method === 'PATCH')
        .map(([url, init]) => [url, JSON.parse(String(init?.body))]),
    ).toEqual([['/api/meal-plan/2', { main: true, scope: 'household' }]])

    rerender(at('home'))

    const after = await upNext()
    expect(after.getByRole('heading', { name: 'Chili' })).toBeVisible()
    expect(after.getByText(/^with/)).toHaveTextContent(
      'with Cornbread and Slaw',
    )
    // A tap on the slaw opens the meal's page on it
    expect(after.getByRole('link', { name: 'Slaw' })).toHaveAttribute(
      'href',
      '/meals/2026-11-25/dinner?dish=3&from=plan',
    )
  })

  it('makes the slaw main from its meal’s page, which Up next then leads with, before the plan loads again', async () => {
    const { rerender } = render(at('home'))
    await upNext()

    globalThis.history.replaceState(
      {},
      '',
      '/meals/2026-11-25/dinner?dish=3&from=plan',
    )
    rerender(at('meal'))
    await userEvent.click(
      screen.getByRole('button', { name: 'Make main dish' }),
    )
    await screen.findByText('Slaw is now the main dish.')
    rerender(at('home'))

    const after = await upNext()
    expect(after.getByRole('heading', { name: 'Slaw' })).toBeVisible()
  })
})
