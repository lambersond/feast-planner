import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UpcomingMeals } from './upcoming-meals'
import { useModals } from '@/hooks/use-modals'
import {
  PlannedMealsProvider,
  useLoadPlannedMeals,
} from '@/hooks/use-planned-meals'
import { RecipesProvider, useLoadRecipes } from '@/hooks/use-recipes'
import type { PlannedMeal } from '@/schemas/meal-plan-schema'
import type { RecipeSummary } from '@/schemas/recipe-schema'

jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

function recipe(id: number, title: string, tags: string[] = []) {
  return {
    id,
    authorId: 1,
    title,
    tags,
    sourceUrl: '',
    sourceName: '',
    imageUrl: '',
    public: false,
    prepTime: 0,
    cookTime: 0,
    totalTime: 45,
  } satisfies RecipeSummary
}

const RECIPES = [
  recipe(1, 'Pancakes', ['breakfast']),
  recipe(2, 'Chicken Tikka', ['indian', 'chicken']),
  recipe(3, 'Rice', ['side']),
  recipe(4, 'Chili'),
]

let nextId = 1
const meal = (
  recipeId: number,
  date: string,
  slot: PlannedMeal['slot'],
): PlannedMeal => ({ id: nextId++, recipeId, date, slot })

const reply = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

type Api = {
  recipes?: RecipeSummary[]
  planned?: PlannedMeal[]
  planStatus?: number
  removeStatus?: number
}

function mockApi({
  recipes = RECIPES,
  planned = [],
  planStatus = 200,
  removeStatus = 204,
}: Api) {
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
    if (url === '/api/user') return reply({ recipes })
    if (url.startsWith('/api/meal-plan?')) {
      return reply({ meals: planned }, planStatus)
    }
    if (init?.method === 'DELETE') return reply({}, removeStatus)
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
}

function Home() {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  return <UpcomingMeals />
}

function renderHome(api: Api = {}) {
  mockApi(api)
  return render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <Home />
      </PlannedMealsProvider>
    </RecipesProvider>,
  )
}

const openModal = jest.fn()

// Saturday, October 10, 2026 at the given time
const setTime = (hours: number, minutes = 0) =>
  jest.setSystemTime(new Date(2026, 9, 10, hours, minutes))

beforeEach(() => {
  nextId = 1
  jest.useFakeTimers({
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
  setTime(12)
  jest.mocked(useModals).mockReturnValue({ openModal, closeModal: jest.fn() })
})

afterEach(() => {
  jest.useRealTimers()
})

const upNext = () => screen.getByRole('region', { name: 'Up next' })
const day = (name: RegExp) => screen.getByRole('region', { name })

describe('components/meal-plan/upcoming-meals', () => {
  it('puts the next meal first, with when it is', async () => {
    renderHome({
      planned: [
        meal(1, '2026-10-10', 'breakfast'),
        meal(2, '2026-10-10', 'dinner'),
        meal(4, '2026-10-11', 'lunch'),
      ],
    })

    await screen.findByRole('heading', { name: 'Meal plan' })
    const next = within(upNext())
    expect(next.getByText('Dinner tonight')).toBeInTheDocument()
    expect(
      next.getByRole('heading', { name: 'Chicken Tikka' }),
    ).toBeInTheDocument()
    expect(next.getByText('45 min')).toBeInTheDocument()
    expect(next.getByText('indian · chicken')).toBeInTheDocument()
    expect(next.getByRole('link', { name: 'View recipe' })).toHaveAttribute(
      'href',
      '/recipes/2',
    )
    expect(
      screen.getByText('3 meals planned through tomorrow'),
    ).toBeInTheDocument()
  })

  it('lists every day, marking the meal that’s up next', async () => {
    renderHome({
      planned: [
        meal(1, '2026-10-10', 'breakfast'),
        meal(2, '2026-10-10', 'dinner'),
        meal(4, '2026-10-11', 'lunch'),
        meal(4, '2026-10-12', 'dinner'),
      ],
    })

    await screen.findByRole('heading', { name: 'Meal plan' })
    const today = within(day(/^Today Oct 10$/))
    expect(today.getByText('Breakfast')).toBeInTheDocument()
    expect(today.getByText('Up next')).toBeInTheDocument()
    expect(
      today.getByRole('link', { name: 'Chicken Tikka' }),
    ).toBeInTheDocument()

    const tomorrow = within(day(/^Tomorrow Oct 11$/))
    expect(tomorrow.getByRole('link', { name: 'Chili' })).toBeInTheDocument()
    expect(tomorrow.queryByText('Up next')).not.toBeInTheDocument()
    expect(day(/^Monday Oct 12$/)).toBeInTheDocument()
  })

  it('moves on once a meal is over', async () => {
    setTime(21, 15)
    renderHome({
      planned: [
        meal(2, '2026-10-10', 'dinner'),
        meal(1, '2026-10-11', 'breakfast'),
      ],
    })

    await screen.findByRole('heading', { name: 'Meal plan' })
    expect(within(upNext()).getByText('Breakfast tomorrow')).toBeInTheDocument()
    // Tonight's dinner stays listed for today
    expect(
      within(day(/^Today/)).getByRole('link', { name: 'Chicken Tikka' }),
    ).toBeInTheDocument()
  })

  it('shows the other recipes planned for the next meal', async () => {
    renderHome({
      planned: [
        meal(2, '2026-10-10', 'dinner'),
        meal(3, '2026-10-10', 'dinner'),
      ],
    })

    await screen.findByRole('heading', { name: 'Meal plan' })
    const next = within(upNext())
    expect(
      next.getByRole('heading', { name: 'Chicken Tikka' }),
    ).toBeInTheDocument()
    expect(next.getByText('With')).toBeInTheDocument()
    expect(next.getByRole('link', { name: 'Rice' })).toHaveAttribute(
      'href',
      '/recipes/3',
    )
  })

  it('leaves out days that have passed', async () => {
    renderHome({
      planned: [
        meal(4, '2026-10-09', 'dinner'),
        meal(2, '2026-10-12', 'dinner'),
      ],
    })

    await screen.findByRole('heading', { name: 'Meal plan' })
    expect(
      screen.queryByRole('link', { name: 'Chili' }),
    ).not.toBeInTheDocument()
    expect(within(upNext()).getByText('Dinner on Monday')).toBeInTheDocument()
    expect(
      screen.getByText('1 meal planned through Monday'),
    ).toBeInTheDocument()
  })

  it.each([
    ['2026-10-10', '1 meal planned for today'],
    ['2026-10-23', '1 meal planned through Fri, Oct 23'],
  ])('says how far the plan goes (%s)', async (date, summary) => {
    renderHome({ planned: [meal(4, date, 'dinner')] })

    expect(await screen.findByText(summary)).toBeInTheDocument()
  })

  it('takes a meal off the plan', async () => {
    renderHome({
      planned: [
        meal(2, '2026-10-10', 'dinner'),
        meal(4, '2026-10-11', 'dinner'),
      ],
    })

    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Remove Chicken Tikka from Dinner tonight',
      }),
    )

    expect(
      await within(upNext()).findByText('Dinner tomorrow'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Chicken Tikka' }),
    ).not.toBeInTheDocument()
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/meal-plan/1',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  it('keeps a meal it couldn’t take off', async () => {
    renderHome({
      planned: [meal(2, '2026-10-10', 'dinner')],
      removeStatus: 500,
    })

    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Remove Chicken Tikka from Dinner tonight',
      }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That meal couldn’t be removed. Try again.',
    )
    expect(
      within(upNext()).getByRole('heading', { name: 'Chicken Tikka' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: 'Remove Chicken Tikka from Dinner tonight',
      }),
    ).toBeEnabled()
  })

  it('opens the planner for more meals', async () => {
    renderHome({ planned: [meal(2, '2026-10-10', 'dinner')] })

    await userEvent.click(
      await screen.findByRole('button', { name: 'Plan more' }),
    )

    expect(openModal).toHaveBeenCalledWith('GenerateMealsModal', {})
  })

  describe('with nothing planned', () => {
    it('asks to plan meals', async () => {
      renderHome()

      expect(
        await screen.findByRole('heading', { name: 'Nothing planned yet' }),
      ).toBeInTheDocument()
      expect(screen.queryByRole('region', { name: 'Up next' })).toBeNull()

      await userEvent.click(screen.getByRole('button', { name: 'Plan meals' }))
      expect(openModal).toHaveBeenCalledWith('GenerateMealsModal', {})
    })

    it('asks for a recipe first when there are none', async () => {
      renderHome({ recipes: [] })

      await userEvent.click(
        await screen.findByRole('button', { name: 'Add your first recipe' }),
      )
      expect(openModal).toHaveBeenCalledWith('RecipeModal', {})
    })
  })

  it('says when the plan couldn’t be loaded', async () => {
    renderHome({ planStatus: 500 })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your meal plan couldn’t be loaded.',
    )
    expect(
      screen.queryByRole('heading', { name: 'Nothing planned yet' }),
    ).not.toBeInTheDocument()
  })
})
