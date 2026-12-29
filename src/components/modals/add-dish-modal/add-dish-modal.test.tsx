import { act, render, screen, waitFor, within } from '@testing-library/react'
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
import type {
  PantryItem,
  PlannedMeal,
  RecentMeal,
  RecipeNeed,
  RecipeNeeds,
  RecipeSummary,
} from '@/schemas/types'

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

// Chili for tomorrow's dinner, so tonight's is empty
const chiliTomorrow: PlannedMeal = {
  ...chiliTonight,
  id: 2,
  date: '2026-10-11',
}

// The pantry, by match, as the API gives it
const stored = (
  id: number,
  name: string,
  match: string,
  more: Partial<PantryItem> = {},
): PantryItem => ({
  id,
  name,
  key: match,
  match,
  seenOn: '2026-10-01',
  ...more,
})

const PANTRY = [
  stored(1, 'Cornmeal', 'cornmeal'),
  stored(2, 'Eggs', 'egg', { expiresOn: '2026-10-11' }),
  stored(3, 'Onions', 'onion'),
  stored(4, 'Rice', 'rice'),
  stored(5, 'Salt', 'salt', { always: true }),
]

const needs = (...names: string[]): RecipeNeed[] =>
  names.map(name => ({ match: name.toLowerCase(), name, canAdd: true }))

// What each recipe needs: all of the rice is at home; the cornbread is
// missing milk, and its eggs expire tomorrow; the salad is missing three
// things; the chili two, with nothing soon to expire
const NEEDS: RecipeNeeds = {
  recipes: [
    {
      recipeId: 4,
      listed: true,
      needs: needs('Romaine', 'Parmesan', 'Egg', 'Lemon juice'),
    },
    { recipeId: 3, listed: true, needs: needs('Rice', 'Salt') },
    {
      recipeId: 2,
      listed: true,
      needs: needs('Cornmeal', 'Egg', 'Milk', 'Salt'),
    },
    {
      recipeId: 1,
      listed: true,
      needs: needs('Onion', 'Ground beef', 'Chili powder', 'Salt'),
    },
  ],
  partial: false,
}

type Api = {
  planned?: PlannedMeal[]
  /** The plan the API says the meals are from. */
  plannedOn?: PlanScopeName
  /** What was had lately. */
  history?: RecentMeal[]
  /** How adding answers, or that it can't reach the network. */
  addStatus?: number | 'offline'
  /** The pantry, or how it fails: with a status, never, or that it can't be reached. */
  pantry?: PantryItem[] | number | 'never' | 'offline'
  /** How the recipe needs answer: with them, failing, or never. */
  recipeNeeds?: RecipeNeeds | number | 'never'
}

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

// How the API answers with what's `given`: as `body` says of it, failing
// with a status, never, or not at all, for want of a connection
function answer<T>(
  given: T | number | 'never' | 'offline',
  body: (value: T) => unknown,
) {
  if (given === 'never') return new Promise(() => {})
  if (given === 'offline') {
    return Promise.reject(new TypeError('Failed to fetch'))
  }
  return typeof given === 'number' ? json({}, given) : json(body(given))
}

function mockApi({
  planned = [chiliTonight],
  plannedOn,
  history = [],
  addStatus = 201,
  pantry = PANTRY,
  recipeNeeds = NEEDS,
}: Api) {
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
    if (url === '/api/user') return json({ recipes: RECIPES })
    if (url.startsWith('/api/pantry?')) {
      return answer(pantry, items => ({ items, scope: 'household' }))
    }
    if (url === '/api/pantry/recipe-needs') {
      return answer(recipeNeeds, needs => needs)
    }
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

// The URLs the modal asked for
const asked = () =>
  jest.mocked(globalThis.fetch).mock.calls.map(([url]) => String(url))

// How many times the modal asked for the pantry
const pantryLoads = () =>
  asked().filter(url => url.startsWith('/api/pantry?')).length

// The browser saying it's online, or offline
const goes = (online: boolean) =>
  act(() => {
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(online)
    globalThis.dispatchEvent(new Event(online ? 'online' : 'offline'))
  })

// Keeps a link that's clicked from being followed, as jsdom can't go to
// another page
const stay = (event: Event) => event.preventDefault()

// Opened for tonight's dinner, with nothing planned for it
const openForEmptyMeal = (api: Api = {}) =>
  openChooser({ planned: [chiliTomorrow], ...api })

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
    // A side for a meal with dishes, so nothing from the pantry
    expect(
      dialog.queryByRole('region', { name: 'From your pantry' }),
    ).not.toBeInTheDocument()
    expect(
      dialog.queryByRole('link', {
        name: 'See what you can make from your pantry',
      }),
    ).not.toBeInTheDocument()
    expect(asked().filter(url => url.startsWith('/api/pantry'))).toEqual([])
  })

  describe('from your pantry, for an empty meal', () => {
    it('offers the 3 that use most of what’s at home first, each saying what it has, then all the recipes', async () => {
      const dialog = await openForEmptyMeal()

      expect(dialog.getByText('Dinner tonight')).toBeInTheDocument()
      const section = await dialog.findByRole('list', {
        name: 'From your pantry',
      })
      expect(
        within(section)
          .getAllByRole('listitem')
          .map(item => item.textContent),
      ).toEqual([
        expect.stringMatching(/^Rice.*All 2 at home$/),
        expect.stringMatching(/^Cornbread.*3 of 4 at home · Missing milk$/),
        expect.stringMatching(
          /^Caesar Salad.*1 of 4 at home · Missing lemon juice, parmesan and romaine$/,
        ),
      ])
      expect(
        dialog.getByRole('heading', { name: 'Your recipes' }),
      ).toBeInTheDocument()
      expect(
        titlesIn(dialog.getByRole('list', { name: 'Your recipes' })),
      ).toEqual(['Caesar Salad', 'Chili', 'Cornbread', 'Rice'])
    })

    it('adds one to the meal', async () => {
      const dialog = await openForEmptyMeal()
      const section = await dialog.findByRole('list', {
        name: 'From your pantry',
      })

      await userEvent.click(
        within(section).getByRole('button', { name: 'Add Cornbread' }),
      )

      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      )
      const [, init] =
        jest
          .mocked(globalThis.fetch)
          .mock.calls.find(([, init]) => init?.method === 'POST') ?? []
      expect(JSON.parse(String(init?.body))).toMatchObject({
        meals: [{ recipeId: 2, date: '2026-10-10', slot: 'dinner' }],
      })
    })

    it('finds them by the words searched for, as the recipes are', async () => {
      const dialog = await openForEmptyMeal()
      await dialog.findByRole('list', { name: 'From your pantry' })
      const search = dialog.getByRole('searchbox', {
        name: 'Search your recipes',
      })
      const offered = () =>
        titlesIn(dialog.getByRole('list', { name: 'From your pantry' }))

      await userEvent.type(search, 'side')
      expect(offered()).toEqual(['Rice', 'Cornbread'])

      // The fourth, found
      await userEvent.clear(search)
      await userEvent.type(search, 'chili')
      expect(offered()).toEqual(['Chili'])

      await userEvent.clear(search)
      await userEvent.type(search, 'tofu')
      expect(
        dialog.queryByRole('region', { name: 'From your pantry' }),
      ).not.toBeInTheDocument()
    })

    it('links to all the pantry can make at the end, even with nothing to offer, and closes', async () => {
      const dialog = await openForEmptyMeal({
        pantry: [stored(5, 'Salt', 'salt', { always: true })],
      })

      const link = dialog.getByRole('link', {
        name: 'See what you can make from your pantry',
      })
      expect(link).toHaveAttribute('href', '/pantry#what-you-can-make')
      expect(
        dialog.queryByRole('region', { name: 'From your pantry' }),
      ).not.toBeInTheDocument()

      document.addEventListener('click', stay)
      try {
        await userEvent.click(link)
      } finally {
        document.removeEventListener('click', stay)
      }
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      )
    })

    it('shows nothing while the pantry loads, as it may have nothing to count', async () => {
      const dialog = await openForEmptyMeal({ pantry: 'never' })

      await dialog.findByRole('list', { name: 'Your recipes' })
      expect(
        dialog.queryByRole('region', { name: 'From your pantry' }),
      ).not.toBeInTheDocument()
      expect(asked()).not.toContain('/api/pantry/recipe-needs')
    })

    it('doesn’t check the recipes when the pantry has only what’s always here', async () => {
      const dialog = await openForEmptyMeal({
        pantry: [stored(5, 'Salt', 'salt', { always: true })],
      })

      await waitFor(() =>
        expect(
          dialog.queryByRole('region', { name: 'From your pantry' }),
        ).not.toBeInTheDocument(),
      )
      expect(asked()).toContain('/api/pantry?today=2026-10-10')
      expect(asked()).not.toContain('/api/pantry/recipe-needs')
      expect(
        dialog.queryByRole('heading', { name: 'Your recipes' }),
      ).not.toBeInTheDocument()
    })

    // Whether the browser says it's offline, and what the section says
    it.each<[string, Api, boolean, string]>([
      [
        'while the recipes are checked',
        { recipeNeeds: 'never' },
        false,
        'Checking your pantry',
      ],
      [
        'when they couldn’t be',
        { recipeNeeds: 500 },
        false,
        'Your pantry couldn’t be checked right now.',
      ],
      [
        'when the pantry couldn’t be loaded',
        { pantry: 500 },
        false,
        'Your pantry couldn’t be checked right now.',
      ],
      [
        'offline',
        {},
        true,
        'You’re offline. Connect to see what your pantry can make.',
      ],
      [
        'offline, with no copy of the pantry saved',
        { pantry: 'offline' },
        true,
        'You’re offline. Connect to see what your pantry can make.',
      ],
    ])('says so %s', async (_case, api, offline, said) => {
      jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(!offline)
      const dialog = await openForEmptyMeal(api)

      const section = dialog.getByRole('region', { name: 'From your pantry' })
      expect(await within(section).findByRole('status')).toHaveTextContent(said)
      // The recipes are checked only once the pantry has loaded, online
      expect(asked().includes('/api/pantry/recipe-needs')).toBe(
        Array.isArray(api.pantry ?? PANTRY) && !offline,
      )
      // The recipes show all the same
      expect(
        dialog.getByRole('list', { name: 'Your recipes' }),
      ).toBeInTheDocument()
    })

    it('checks the pantry again once the connection’s back', async () => {
      jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      const dialog = await openForEmptyMeal({ pantry: 'offline' })
      // The pantry failed to load, for want of a connection
      await act(() => Promise.resolve())

      mockApi({ planned: [chiliTomorrow] })
      goes(true)

      expect(
        await dialog.findByRole('list', { name: 'From your pantry' }),
      ).toBeInTheDocument()
    })

    it('keeps what it offers when the pantry can’t be loaded again', async () => {
      const dialog = await openForEmptyMeal()
      await dialog.findByRole('list', { name: 'From your pantry' })

      // Loaded again as the connection drops and comes back, and failing
      mockApi({ planned: [chiliTomorrow], pantry: 500 })
      goes(false)
      goes(true)

      await waitFor(() => expect(pantryLoads()).toBe(2))
      expect(
        await dialog.findByRole('list', { name: 'From your pantry' }),
      ).toBeInTheDocument()
      expect(dialog.queryByRole('status')).not.toBeInTheDocument()
    })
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
