import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { WeekPage } from './week-page'
import { useModals } from '@/hooks/use-modals'
import {
  PlannedMealsProvider,
  useLoadPlannedMeals,
} from '@/hooks/use-planned-meals'
import { RecipesProvider, useLoadRecipes } from '@/hooks/use-recipes'
import type { PlannedMeal } from '@/schemas/meal-plan-schema'
import type { RecipeSummary } from '@/schemas/recipe-schema'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({ redirect: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

function recipe(id: number, title: string, calories = 0): RecipeSummary {
  return {
    id,
    authorId: 1,
    title,
    calories,
    tags: [],
    sourceUrl: '',
    sourceName: '',
    imageUrl: '',
    public: false,
    prepTime: 0,
    cookTime: 0,
    totalTime: 30,
  }
}

const RECIPES = [
  recipe(1, 'Chili'),
  recipe(2, 'Cornbread', 200),
  recipe(3, 'Pancakes', 450),
  recipe(4, 'Tacos', 650),
]

let nextId = 1
const meal = (
  recipeId: number,
  date: string,
  slot: PlannedMeal['slot'],
  cookedOn?: string,
): PlannedMeal => ({
  id: nextId++,
  recipeId,
  date,
  slot,
  ...(cookedOn && { cookedOn }),
})

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

type Api = {
  /** Meals from today on, as the plan loads them. */
  planned?: PlannedMeal[]
  /** Meals of days before today. */
  past?: PlannedMeal[]
  pastStatus?: number
}

function mockApi({ planned = [], past = [], pastStatus = 200 }: Api) {
  globalThis.fetch = jest.fn((url: string) => {
    if (url === '/api/user') return json({ recipes: RECIPES })
    if (url.startsWith('/api/meal-plan/history?')) return json({ recipes: [] })
    if (/^\/api\/meal-plan\?from=[\d-]+&to=[\d-]+$/.test(url)) {
      return json({ meals: past }, pastStatus)
    }
    if (url.startsWith('/api/meal-plan?')) return json({ meals: planned })
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
}

function Loaded({ start }: Readonly<{ start?: string }>) {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  return <WeekPage start={start} />
}

function renderWeek(api: Api = {}, start?: string) {
  mockApi(api)
  return render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <Loaded start={start} />
      </PlannedMealsProvider>
    </RecipesProvider>,
  )
}

const openModal = jest.fn()
const day = (name: RegExp) => within(screen.getByRole('region', { name }))
const pastRequests = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.map(([url]) => String(url))
    .filter(url => url.includes('&to='))

beforeEach(() => {
  nextId = 1
  openModal.mockReset()
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  jest.mocked(useModals).mockReturnValue({ openModal, closeModal: jest.fn() })
  // Wednesday, October 14, 2026 at noon. Only the clock is fake.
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

describe('components/meal-plan/week', () => {
  it('shows this week, Sunday to Saturday, with what was cooked', async () => {
    renderWeek({
      past: [meal(1, '2026-10-12', 'dinner', '2026-10-12')],
      planned: [
        meal(4, '2026-10-14', 'dinner'),
        meal(2, '2026-10-14', 'dinner'),
        meal(3, '2026-10-17', 'breakfast'),
      ],
    })

    expect(
      await screen.findByRole('heading', { name: 'This week', level: 1 }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText('Oct 11 to Oct 17 · 3 meals, 1 cooked'),
    ).toBeInTheDocument()
    expect(
      screen
        .getAllByRole('region')
        .map(region => region.querySelector('h2 span')?.textContent),
    ).toEqual(['Sun', 'Mon', 'Tue', 'Today', 'Thu', 'Fri', 'Sat'])
    expect(day(/^Sun/).getByText('Nothing planned')).toBeInTheDocument()
    expect(day(/^Mon/).getByText('Cooked:')).toBeInTheDocument()
    expect(day(/^Mon/).getByRole('link', { name: 'Chili' })).toHaveAttribute(
      'href',
      '/recipes/1',
    )
    expect(day(/^Today/).getByRole('link', { name: 'Tacos' })).toBeVisible()
    // A serving of each dish, when the recipes say
    expect(day(/^Today/).getByText('850 cal')).toBeInTheDocument()
    expect(day(/^Sat/).getByText('450 cal')).toBeInTheDocument()
    expect(day(/^Mon/).queryByText(/ cal$/)).not.toBeInTheDocument()
    expect(day(/^Today/).getByRole('link', { name: 'Cornbread' })).toBeVisible()
    expect(pastRequests()).toEqual([
      '/api/meal-plan?from=2026-10-11&to=2026-10-13',
    ])
  })

  it('adds dishes only to meals still to come', async () => {
    renderWeek({ planned: [meal(4, '2026-10-14', 'dinner')] })
    await screen.findByText(/Oct 11 to Oct 17 ·/)

    // Breakfast and lunch are over by noon, and the days before are past
    expect(
      day(/^Today/).queryByRole('button', { name: /Breakfast/ }),
    ).not.toBeInTheDocument()
    expect(day(/^Tue/).queryAllByRole('button')).toHaveLength(0)

    await userEvent.click(
      day(/^Today/).getByRole('button', {
        name: 'Add a dish to Dinner tonight',
      }),
    )

    expect(openModal).toHaveBeenCalledWith('AddDishModal', {
      date: '2026-10-14',
      slot: 'dinner',
    })
  })

  it('doesn’t add to a meal that’s been cooked', async () => {
    renderWeek({
      planned: [meal(4, '2026-10-14', 'dinner', '2026-10-14')],
    })
    await screen.findByText(/Oct 11 to Oct 17 ·/)

    expect(day(/^Today/).getByText('Cooked:')).toBeInTheDocument()
    expect(
      day(/^Today/).queryByRole('button', { name: /Dinner/ }),
    ).not.toBeInTheDocument()
  })

  it('moves between weeks', async () => {
    renderWeek(
      {
        planned: [
          meal(4, '2026-10-14', 'dinner'),
          meal(3, '2026-10-20', 'breakfast'),
        ],
      },
      '2026-10-21',
    )

    expect(
      await screen.findByRole('heading', { name: 'Week of Oct 18', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByText('Oct 18 to Oct 24 · 1 meal')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Last week' })).toHaveAttribute(
      'href',
      '/week?start=2026-10-11',
    )
    expect(screen.getByRole('link', { name: 'This week' })).toHaveAttribute(
      'href',
      '/week',
    )
    expect(screen.getByRole('link', { name: 'Next week' })).toHaveAttribute(
      'href',
      '/week?start=2026-10-25',
    )
    // Every day is still to come, so nothing's asked of the server
    expect(pastRequests()).toEqual([])
  })

  it('shows a week that’s over', async () => {
    renderWeek(
      { past: [meal(1, '2026-09-30', 'dinner', '2026-09-30')] },
      '2026-10-01',
    )

    expect(
      await screen.findByText('Sep 27 to Oct 3 · 1 meal, 1 cooked'),
    ).toBeInTheDocument()
    expect(pastRequests()).toEqual([
      '/api/meal-plan?from=2026-09-27&to=2026-10-03',
    ])
    expect(
      screen.queryByRole('button', { name: 'Plan meals' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Add a dish/ }),
    ).not.toBeInTheDocument()
  })

  it('shows this week for a day that isn’t one', async () => {
    renderWeek({}, 'someday')

    expect(
      await screen.findByRole('heading', { name: 'This week', level: 1 }),
    ).toBeInTheDocument()
  })

  it('says when the days before today couldn’t be loaded', async () => {
    renderWeek({ pastStatus: 500 })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The days before today couldn’t be loaded.',
    )
  })

  it('leads to the cooked meals and the planner', async () => {
    renderWeek()

    expect(
      await screen.findByRole('link', { name: 'Cooked meals' }),
    ).toHaveAttribute('href', '/cooked')
    await userEvent.click(screen.getByRole('button', { name: 'Plan meals' }))
    expect(openModal).toHaveBeenCalledWith('GenerateMealsModal', {})
  })
})
