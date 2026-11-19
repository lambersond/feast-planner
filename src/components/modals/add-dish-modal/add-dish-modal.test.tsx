import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ModalProvider } from '@/components/modals/modal-provider'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { useModals } from '@/hooks/use-modals'
import {
  useLoadPlannedMeals,
  useUpcomingMeals,
} from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { PlannedMeal, RecentMeal, RecipeSummary } from '@/schemas/types'

function recipe(id: number, title: string, tags: string[]): RecipeSummary {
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
    totalTime: 30,
  }
}

const RECIPES = [
  recipe(1, 'Chili', ['dinner']),
  recipe(2, 'Cornbread', ['side', 'bread']),
  recipe(3, 'Rice', ['side']),
  { ...recipe(4, 'Caesar Salad', ['salad']), addedBy: 'Sam' },
]

// Saturday, October 10, 2026 at noon
const NOW = new Date(2026, 9, 10, 12)

const chiliTonight: PlannedMeal = {
  id: 1,
  recipeId: 1,
  date: '2026-10-10',
  slot: 'dinner',
}

type Api = {
  planned?: PlannedMeal[]
  /** The plan the API says the meals are from. */
  plannedOn?: PlanScopeName
  /** What was had lately. */
  history?: RecentMeal[]
  /** How adding answers, or that it can't reach the network. */
  addStatus?: number | 'offline'
}

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

function mockApi({
  planned = [chiliTonight],
  plannedOn,
  history = [],
  addStatus = 201,
}: Api) {
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
    if (url === '/api/user') return json({ recipes: RECIPES })
    if (url.startsWith('/api/meal-plan/history?')) {
      return json({ recipes: history })
    }
    if (url.startsWith('/api/meal-plan?')) {
      return json({ meals: planned, scope: plannedOn })
    }
    if (url === '/api/meal-plan' && init?.method === 'POST') {
      if (addStatus === 'offline') {
        return Promise.reject(new TypeError('Failed to fetch'))
      }
      if (addStatus >= 400) {
        return json(
          { error: 'NOT_FOUND', message: 'That one’s gone.' },
          addStatus,
        )
      }
      const { meals } = JSON.parse(String(init.body))
      return json(
        { meals: meals.map((meal: object) => ({ id: 100, ...meal })) },
        201,
      )
    }
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
}

// Opened the way the home page opens it, for tonight's dinner
function Home() {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  const { openModal } = useModals()
  const meals = useUpcomingMeals()
  return (
    <>
      <button
        type='button'
        onClick={() =>
          openModal('AddDishModal', { date: '2026-10-10', slot: 'dinner' })
        }
      >
        Open
      </button>
      <p>{`Planned: ${meals.map(meal => meal.recipe.title).join(', ')}`}</p>
    </>
  )
}

async function openChooser(api: Api = {}) {
  mockApi(api)
  render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <ModalProvider>
          <Home />
        </ModalProvider>
      </PlannedMealsProvider>
    </RecipesProvider>,
  )
  await screen.findByText(/^Planned: Chili/)
  await userEvent.click(screen.getByRole('button', { name: 'Open' }))
  const dialog = await screen.findByRole('dialog', { name: 'Add a dish' })
  await within(dialog).findByRole('list', { name: 'Your recipes' })
  return within(dialog)
}

const titlesIn = (list: HTMLElement) =>
  within(list)
    .getAllByRole('listitem')
    .map(item => item.querySelector('p')?.textContent)

beforeEach(() => {
  localStorage.clear()
  forgetPlanScope()
  // Only the clock is fake, so promises and user events run as usual
  jest.useFakeTimers({
    now: NOW,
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
  jest.restoreAllMocks()
})

describe('components/modals/add-dish-modal', () => {
  it('offers the recipes not in the meal yet, A to Z', async () => {
    const dialog = await openChooser()

    expect(dialog.getByText('Dinner tonight, with Chili')).toBeInTheDocument()
    expect(
      titlesIn(dialog.getByRole('list', { name: 'Your recipes' })),
    ).toEqual(['Caesar Salad', 'Cornbread', 'Rice'])
  })

  it('finds recipes by name or tag', async () => {
    const dialog = await openChooser()
    const search = dialog.getByRole('searchbox', {
      name: 'Search your recipes',
    })

    await userEvent.type(search, 'side')
    expect(
      titlesIn(dialog.getByRole('list', { name: 'Your recipes' })),
    ).toEqual(['Cornbread', 'Rice'])

    await userEvent.clear(search)
    await userEvent.type(search, 'CORN')
    expect(
      titlesIn(dialog.getByRole('list', { name: 'Your recipes' })),
    ).toEqual(['Cornbread'])

    await userEvent.clear(search)
    await userEvent.type(search, 'tofu')
    expect(
      dialog.getByText('None of your recipes match “tofu”.'),
    ).toBeInTheDocument()
    expect(
      dialog.getByRole('button', { name: 'Pick one for me' }),
    ).toBeDisabled()
  })

  it('picks one for you, favoring ones not had lately', async () => {
    // Every recipe draws the same, so weight alone decides
    jest.spyOn(Math, 'random').mockReturnValue(0.5)
    const dialog = await openChooser({
      history: [
        { recipeId: 2, lastHad: '2026-10-08', times: 1 },
        { recipeId: 3, lastHad: '2026-10-10', times: 1 },
      ],
    })
    const list = dialog.getByRole('list', { name: 'Your recipes' })
    expect(within(list).getByText('You had it 2 days ago')).toBeInTheDocument()
    expect(within(list).getByText('You had it today')).toBeInTheDocument()

    await userEvent.click(
      dialog.getByRole('button', { name: 'Pick one for me' }),
    )

    const picked = dialog.getByRole('region', { name: 'Picked for you' })
    expect(within(picked).getByText('Caesar Salad')).toBeInTheDocument()

    await userEvent.click(dialog.getByRole('button', { name: 'Pick another' }))

    expect(
      within(dialog.getByRole('region', { name: 'Picked for you' })).getByText(
        'Cornbread',
      ),
    ).toBeInTheDocument()
  })

  it('adds the dish to the meal', async () => {
    const dialog = await openChooser()

    await userEvent.click(
      within(dialog.getByRole('list', { name: 'Your recipes' })).getByRole(
        'button',
        { name: 'Add Cornbread' },
      ),
    )

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(screen.getByText('Planned: Chili, Cornbread')).toBeInTheDocument()
    const [, init] =
      jest
        .mocked(globalThis.fetch)
        .mock.calls.find(([, init]) => init?.method === 'POST') ?? []
    expect(JSON.parse(String(init?.body))).toEqual({
      meals: [{ recipeId: 2, date: '2026-10-10', slot: 'dinner' }],
      scope: 'household',
    })
  })

  it('adds the dish to the plan the meal is on', async () => {
    // The household's was asked for, and the person's own came back
    const dialog = await openChooser({ plannedOn: 'me' })

    await userEvent.click(
      within(dialog.getByRole('list', { name: 'Your recipes' })).getByRole(
        'button',
        { name: 'Add Rice' },
      ),
    )

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    const [, init] =
      jest
        .mocked(globalThis.fetch)
        .mock.calls.find(([, init]) => init?.method === 'POST') ?? []
    expect(JSON.parse(String(init?.body))).toMatchObject({ scope: 'me' })
  })

  it('says whose another member’s recipe is', async () => {
    const dialog = await openChooser()

    const salad = within(
      dialog.getByRole('list', { name: 'Your recipes' }),
    ).getByRole('button', { name: 'Add Caesar Salad' })

    expect(salad.closest('li')).toHaveTextContent(/Caesar SaladSam’s/)
    expect(
      within(dialog.getByRole('list', { name: 'Your recipes' }))
        .getByRole('button', { name: 'Add Rice' })
        .closest('li'),
    ).not.toHaveTextContent('’s')
  })

  it.each([
    [500, 'That dish couldn’t be added. Try again.'],
    [404, 'That one’s gone.'],
    ['offline', 'You’re offline. Try again once you’re connected.'],
  ] as const)(
    'says when the dish couldn’t be added (%s)',
    async (status, message) => {
      const dialog = await openChooser({ addStatus: status })
      if (status === 'offline') {
        jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      }

      await userEvent.click(
        within(dialog.getByRole('list', { name: 'Your recipes' })).getByRole(
          'button',
          { name: 'Add Rice' },
        ),
      )

      expect(await dialog.findByRole('alert')).toHaveTextContent(message)
      expect(
        screen.getByRole('dialog', { name: 'Add a dish' }),
      ).toBeInTheDocument()
    },
  )
})
