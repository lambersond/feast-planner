import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { CookedPage } from './cooked-page'
import { useModals } from '@/hooks/use-modals'
import { RecipesProvider, useLoadRecipes } from '@/hooks/use-recipes'
import type { CookedMeals, PlannedMeal } from '@/schemas/meal-plan-schema'
import type { RecipeSummary } from '@/schemas/recipe-schema'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({ redirect: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

function recipe(
  id: number,
  title: string,
  tags: string[] = [],
  calories = 0,
): RecipeSummary {
  return {
    id,
    authorId: 1,
    title,
    calories,
    tags,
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
  recipe(1, 'Chili', ['dinner'], 650),
  recipe(2, 'Cornbread'),
  recipe(3, 'Tacos'),
]

let nextId = 1
const cooked = (
  recipeId: number,
  cookedOn: string,
  slot: PlannedMeal['slot'] = 'dinner',
): PlannedMeal => ({
  id: nextId++,
  recipeId,
  date: cookedOn,
  slot,
  cookedOn,
})

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

// What the API answers for each look back, in turn
let answers: { status?: number; body?: CookedMeals }[] = []

function mockApi() {
  globalThis.fetch = jest.fn((url: string) => {
    if (url === '/api/user') return json({ recipes: RECIPES })
    if (url.startsWith('/api/meal-plan/cooked?')) {
      const { status = 200, body } = answers.shift() ?? {}
      return json(body ?? { meals: [], earlier: false }, status)
    }
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
}

function Loaded() {
  useLoadRecipes(true)
  return <CookedPage />
}

function renderPage() {
  mockApi()
  return render(
    <RecipesProvider>
      <Loaded />
    </RecipesProvider>,
  )
}

const openModal = jest.fn()
const cookedRequests = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.map(([url]) => String(url))
    .filter(url => url.startsWith('/api/meal-plan/cooked?'))

beforeEach(() => {
  nextId = 1
  answers = []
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

describe('components/meal-plan/cooked', () => {
  it('lists what was cooked by day and meal, the latest first', async () => {
    answers = [
      {
        body: {
          meals: [
            cooked(1, '2026-10-14'),
            cooked(2, '2026-10-14'),
            cooked(3, '2026-10-13', 'lunch'),
            cooked(1, '2026-10-02'),
          ],
          earlier: false,
        },
      },
    ]
    renderPage()

    expect(
      await screen.findByText('3 meals cooked since Jul 17'),
    ).toBeInTheDocument()
    expect(
      screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent),
    ).toEqual(['Today', 'Yesterday', 'Friday, Oct 2'])
    const today = within(screen.getByRole('region', { name: 'Today' }))
    expect(today.getByText('Dinner')).toBeInTheDocument()
    expect(today.getAllByRole('link').map(link => link.textContent)).toEqual([
      'Chili',
      'Cornbread',
    ])
    expect(screen.getByText('Chili ×2')).toBeInTheDocument()
    // Cornbread doesn't say, so there's more than this
    expect(today.getByText('650+ cal')).toBeInTheDocument()
    expect(cookedRequests()).toEqual([
      '/api/meal-plan/cooked?since=2026-07-17&until=2026-10-14',
    ])
    expect(
      screen.queryByRole('button', { name: 'Show earlier meals' }),
    ).not.toBeInTheDocument()
  })

  it('looks further back on request', async () => {
    answers = [
      { body: { meals: [cooked(1, '2026-10-14')], earlier: true } },
      { body: { meals: [cooked(3, '2026-06-01')], earlier: false } },
    ]
    renderPage()

    await userEvent.click(
      await screen.findByRole('button', { name: 'Show earlier meals' }),
    )

    expect(await screen.findByText('Monday, Jun 1')).toBeInTheDocument()
    expect(cookedRequests().at(-1)).toBe(
      '/api/meal-plan/cooked?since=2026-04-18&until=2026-07-16',
    )
    expect(screen.getByText('2 meals cooked since Apr 18')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Show earlier meals' }),
    ).not.toBeInTheDocument()
  })

  it('plans a recipe again, then says where it went', async () => {
    answers = [{ body: { meals: [cooked(1, '2026-10-13')], earlier: false } }]
    renderPage()

    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Add Chili to the plan again',
      }),
    )

    expect(openModal).toHaveBeenCalledWith('AddToPlanModal', {
      recipe: { id: 1, title: 'Chili', tags: ['dinner'] },
      onAdded: expect.any(Function),
    })
    const [[, { onAdded }]] = openModal.mock.calls
    act(() => onAdded({ date: '2026-10-15', slot: 'dinner' }))
    expect(screen.getByText('Added to dinner tomorrow.')).toBeInTheDocument()
  })

  it('says when nothing was cooked lately', async () => {
    renderPage()

    expect(await screen.findByText('Nothing cooked lately')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Go to the meal plan' }),
    ).toHaveAttribute('href', '/')
  })

  it('says when the meals couldn’t be loaded', async () => {
    answers = [{ status: 500 }]
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your cooked meals couldn’t be loaded.',
    )
  })
})
