import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { PlanMealsPage } from '../plan-meals-page'
import { ModalProvider } from '@/components/modals/modal-provider'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { useLoadPlannedMeals } from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import type { PantryItem, RecipeNeeds, RecipeSummary } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
  usePathname: () => '/plan',
  useRouter: jest.fn(),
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

const RECIPES = [
  recipe(1, 'Tomato Soup'),
  recipe(2, 'Pancakes'),
  recipe(3, 'Chili'),
  recipe(4, 'Gazpacho'),
]

// Saturday, October 10, 2026 at 9am
const NOW = new Date(2026, 9, 10, 9)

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

const SALT = stored(3, 'Salt', 'salt', { always: true })
const PANTRY = [
  stored(1, 'Tomatoes', 'tomato'),
  stored(2, 'Onions', 'onion'),
  SALT,
]

const needs = (...names: string[]) =>
  names.map(name => ({ match: name.toLowerCase(), name, canAdd: true }))

// The soup has everything at home; the pancakes list no ingredients; the
// chili misses 2 things; and the gazpacho has its tomatoes at home but
// misses 5 other things
const NEEDS: RecipeNeeds = {
  recipes: [
    {
      recipeId: 4,
      listed: true,
      needs: needs(
        'Tomato',
        'Cucumber',
        'Bell pepper',
        'Garlic',
        'Olive oil',
        'Red wine vinegar',
      ),
    },
    {
      recipeId: 3,
      listed: true,
      needs: needs('Onion', 'Beef', 'Chili powder'),
    },
    { recipeId: 2, listed: false, needs: [] },
    { recipeId: 1, listed: true, needs: needs('Tomato', 'Onion', 'Salt') },
  ],
  partial: false,
}

type Api = {
  pantry?: PantryItem[]
  /** How the recipe needs answer each time, the last again after that. */
  recipeNeeds?: (RecipeNeeds | number)[]
}

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

function mockApi({ pantry = PANTRY, recipeNeeds = [NEEDS] }: Api) {
  const answers = [...recipeNeeds]
  globalThis.fetch = jest.fn((url: string) => {
    if (url === '/api/user') return json({ recipes: RECIPES })
    if (url.startsWith('/api/meal-plan/history?')) {
      return json({ recipes: [] })
    }
    if (url.startsWith('/api/meal-plan?')) {
      return json({ meals: [], scope: 'me' })
    }
    if (url.startsWith('/api/pantry?')) {
      return json({ items: pantry, scope: 'me' })
    }
    if (url === '/api/pantry/recipe-needs') {
      const answer = answers.length > 1 ? answers.shift() : answers[0]
      return typeof answer === 'number' ? json({}, answer) : json(answer)
    }
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
}

// The page with the recipes and the plan loading, as the app's providers do
function Loaded() {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  return <PlanMealsPage />
}

function renderPage(api: Api = {}) {
  mockApi(api)
  return render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <ModalProvider>
          <Loaded />
        </ModalProvider>
      </PlannedMealsProvider>
    </RecipesProvider>,
  )
}

// The recipe needs wait until the returned function is called
function holdNeeds() {
  const answer = globalThis.fetch
  let release: VoidFunction | undefined
  globalThis.fetch = jest.fn((url: string) =>
    url === '/api/pantry/recipe-needs'
      ? new Promise(resolve => {
          release = () => resolve(answer(url))
        })
      : answer(url),
  ) as never
  return () => release?.()
}

const asked = () =>
  jest.mocked(globalThis.fetch).mock.calls.map(([url]) => String(url))

const pickButton = () => screen.findByRole('button', { name: 'Pick meals' })
const choose = (name: string) =>
  userEvent.click(screen.getByRole('radio', { name }))
const yourMeals = () =>
  within(screen.getByRole('region', { name: 'Your meals' }))

function plannedMeals() {
  return yourMeals()
    .queryAllByRole('link')
    .map(link => link.textContent)
    .toSorted((a, b) => String(a).localeCompare(String(b)))
}

beforeEach(() => {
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
  localStorage.clear()
  resetHouseholdState()
  forgetPlanScope()
  jest.mocked(useSession).mockReturnValue({
    data: { user: { id: 1 }, expires: '' },
    status: 'authenticated',
    update: jest.fn(),
  })
  jest.mocked(useRouter).mockReturnValue({ push: jest.fn() } as never)
})

afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

describe('components/plan-meals, planning from the pantry', () => {
  it('picks only what the pantry has everything for, once it’s checked, and remembers the choice', async () => {
    const { unmount } = renderPage()
    await pickButton()
    expect(asked().filter(url => url.startsWith('/api/pantry'))).toEqual([])

    const release = holdNeeds()
    await choose('Everything at home')
    expect(await screen.findByText('Checking your pantry')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pick meals' })).toBeDisabled()
    release()

    expect(
      await screen.findByText('1 of 4 recipes matches'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        '1 recipe doesn’t list ingredients, so it’s not included.',
      ),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

    expect(plannedMeals()).toEqual(['Tomato Soup'])
    expect(
      screen.getByText('That’s every recipe that matches.'),
    ).toBeInTheDocument()
    // The summary on phones
    expect(
      screen.getByText('Everything at home', { selector: 'p' }),
    ).toBeInTheDocument()

    unmount()
    renderPage()

    expect(
      await screen.findByRole('radio', { name: 'Everything at home' }),
    ).toBeChecked()
  })

  it('picks a recipe with its main thing at home under At least one thing at home, but not under Missing up to 3 things', async () => {
    renderPage()
    await pickButton()

    await choose('Missing up to 3 things')
    await screen.findByText('2 of 4 recipes match')
    await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
    expect(plannedMeals()).toEqual(['Chili', 'Tomato Soup'])

    await choose('At least one thing at home')
    expect(screen.getByText('3 of 4 recipes match')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Pick again' }))
    expect(plannedMeals()).toEqual(['Chili', 'Gazpacho', 'Tomato Soup'])
  })

  it('says what the pantry has of each pick with a pantry choice, and nothing with any recipe', async () => {
    renderPage()
    await pickButton()

    await choose('Missing up to 3 things')
    await screen.findByText('2 of 4 recipes match')
    await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

    expect(yourMeals().getByText('All 3 at home')).toBeInTheDocument()
    expect(
      yourMeals().getByText('1 of 3 at home · Missing beef and chili powder'),
    ).toBeInTheDocument()

    await choose('Any recipe')
    expect(yourMeals().queryByText(/ at home/)).not.toBeInTheDocument()
  })

  it('picks the rest from the other recipes, keeping the pick and its time, for any recipe from then on', async () => {
    localStorage.setItem(
      'feast-planner:meal-plan:1',
      JSON.stringify({ count: 4 }),
    )
    renderPage()
    await pickButton()
    await choose('Everything at home')
    await screen.findByText('1 of 4 recipes matches')
    await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
    // Moved to Sunday, so the rest fill around it
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Day for Tomato Soup' }),
      '2026-10-11',
    )

    expect(
      screen.getByText('That’s every recipe that matches.'),
    ).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Pick the rest from your other recipes',
      }),
    )

    expect(plannedMeals()).toEqual([
      'Chili',
      'Gazpacho',
      'Pancakes',
      'Tomato Soup',
    ])
    const days = yourMeals().getAllByRole('combobox', { name: /^Day for / })
    expect(days.map(day => (day as HTMLSelectElement).value)).toEqual([
      '2026-10-11',
      '2026-10-10',
      '2026-10-12',
      '2026-10-13',
    ])
    expect(screen.getByRole('radio', { name: 'Any recipe' })).toBeChecked()
    expect(days[1]).toHaveFocus()
    expect(
      screen.queryByRole('button', {
        name: 'Pick the rest from your other recipes',
      }),
    ).not.toBeInTheDocument()
  })

  it('asks for what’s at home first when the pantry has only what’s always here', async () => {
    renderPage({ pantry: [SALT] })
    await pickButton()

    await choose('Missing up to 3 things')

    expect(
      await screen.findByText('Add what you have at home to your pantry first'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pick meals' })).toBeDisabled()
    // Nothing ran out, as nothing could be picked from
    expect(screen.queryByText(/^That’s every recipe/)).not.toBeInTheDocument()
    expect(asked()).toContain('/api/pantry?today=2026-10-10')
    expect(asked()).not.toContain('/api/pantry/recipe-needs')
  })

  it('says when the recipes couldn’t be checked, and keeps focus on what it says as it checks again', async () => {
    renderPage({ recipeNeeds: [500, NEEDS] })
    await pickButton()

    await choose('Everything at home')
    const line = await screen.findByText(
      'Your pantry couldn’t be checked right now.',
    )
    expect(screen.getByRole('button', { name: 'Pick meals' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(line).toHaveFocus()
    await waitFor(() =>
      expect(line).toHaveTextContent('1 of 4 recipes matches'),
    )
    expect(line).toHaveFocus()
    expect(
      screen.queryByRole('button', { name: 'Try again' }),
    ).not.toBeInTheDocument()
  })

  it('waits for a connection to pick again or swap with a remembered choice, saying so by the picks too', async () => {
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    localStorage.setItem(
      'feast-planner:meal-plan:1',
      JSON.stringify({
        pantry: 'all-at-home',
        picks: [
          { recipeId: 1, date: '2026-10-10', slot: 'dinner' },
          { recipeId: 3, date: '2026-10-11', slot: 'dinner' },
        ],
      }),
    )
    renderPage()
    const offline = 'You’re offline. Connect to see what your pantry can make.'

    const again = await screen.findByRole('button', { name: 'Pick again' })
    expect(await yourMeals().findByText(offline)).toBeInTheDocument()
    // And under Pick again
    expect(screen.getAllByText(offline)).toHaveLength(2)
    expect(again).toBeDisabled()
    for (const swap of screen.getAllByRole('button', { name: /^Swap / })) {
      expect(swap).toBeDisabled()
    }
    expect(asked()).not.toContain('/api/pantry/recipe-needs')
  })
})
