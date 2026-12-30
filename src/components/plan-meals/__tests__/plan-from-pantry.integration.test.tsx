import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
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
import type {
  PantryItem,
  RecentMeal,
  RecipeNeeds,
  RecipeSummary,
} from '@/schemas/types'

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
// chili has its onion at home but misses 2 things; and the gazpacho has its
// tomatoes at home but misses 5 other things. So at Some, the soup is 4
// times as likely to be picked as the pancakes, the chili twice, and the
// gazpacho 1.5 times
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
  /** The statuses the pantry fails with, in turn, before it loads. */
  pantryFails?: number[]
  history?: RecentMeal[]
  /** How the recipe needs answer each time, the last again after that. */
  recipeNeeds?: (RecipeNeeds | number)[]
}

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

function mockApi({
  pantry = PANTRY,
  pantryFails = [],
  history = [],
  recipeNeeds = [NEEDS],
}: Api) {
  const fails = [...pantryFails]
  const answers = [...recipeNeeds]
  globalThis.fetch = jest.fn((url: string) => {
    if (url === '/api/user') return json({ recipes: RECIPES })
    if (url.startsWith('/api/meal-plan/history?')) {
      return json({ recipes: history })
    }
    if (url.startsWith('/api/meal-plan?')) {
      return json({ meals: [], scope: 'me' })
    }
    if (url.startsWith('/api/pantry?')) {
      const status = fails.shift()
      return status ? json({}, status) : json({ items: pantry, scope: 'me' })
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

const KEY = 'feast-planner:meal-plan:1'

const asked = () =>
  jest.mocked(globalThis.fetch).mock.calls.map(([url]) => String(url))

const UNCHECKED =
  'Your pantry couldn’t be checked, so picks aren’t sorted by it.'
const SERVING = 'Things for serving and water aren’t counted.'

const slider = () =>
  screen.getByRole('slider', { name: 'How much your pantry counts' })
const pickButton = (name = 'Pick meals') =>
  screen.findByRole('button', { name })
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
  it('waits for the pantry, then favors what it has more of, ignores it at Not at all, and remembers the stop', async () => {
    // The same draw for each, so their weight alone decides
    jest.spyOn(Math, 'random').mockReturnValue(0.5)
    localStorage.setItem(
      KEY,
      JSON.stringify({
        count: 2,
        picks: [{ recipeId: 2, date: '2026-10-10', slot: 'dinner' }],
      }),
    )
    const { unmount } = renderPage()
    const release = holdNeeds()

    const again = await pickButton('Pick again')
    expect(await yourMeals().findByText('Checking your pantry')).toBeVisible()
    // And under Pick again
    expect(screen.getAllByText('Checking your pantry')).toHaveLength(2)
    expect(again).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Swap / })).toBeDisabled()
    expect(slider()).toHaveAttribute('aria-valuetext', 'Some')
    expect(slider()).toHaveAccessibleDescription(
      'Recipes that use more of your pantry come up more often. Any recipe can still be picked.',
    )
    release()

    expect(
      await screen.findByText('Picking from all 4 recipes'),
    ).toBeInTheDocument()
    // The pancakes list no ingredients, yet aren't said to be left out
    expect(screen.getByText(SERVING)).toBeInTheDocument()
    expect(screen.queryByText(/not included/)).not.toBeInTheDocument()
    await userEvent.click(again)
    expect(plannedMeals()).toEqual(['Chili', 'Tomato Soup'])
    expect(yourMeals().getByText('All 3 at home')).toBeInTheDocument()
    expect(
      yourMeals().getByText('1 of 3 at home · Missing beef and chili powder'),
    ).toBeInTheDocument()
    // The summary on phones
    expect(screen.getByText('Pantry: some', { selector: 'p' })).toBeVisible()
    // Swapping favors it too: the gazpacho over the pancakes
    await userEvent.click(
      screen.getByRole('button', { name: 'Swap Chili for another recipe' }),
    )
    expect(plannedMeals()).toEqual(['Gazpacho', 'Tomato Soup'])

    fireEvent.change(slider(), { target: { value: '0' } })
    expect(slider()).toHaveAttribute('aria-valuetext', 'Not at all')
    expect(slider()).toHaveAccessibleDescription('Picks ignore your pantry.')
    expect(yourMeals().queryByText(/ at home/)).not.toBeInTheDocument()
    expect(screen.queryByText(SERVING)).not.toBeInTheDocument()
    await userEvent.click(again)
    expect(plannedMeals()).toEqual(['Pancakes', 'Tomato Soup'])
    expect(screen.getByText('From all your recipes')).toBeVisible()

    unmount()
    renderPage()

    await pickButton('Pick again')
    expect(slider()).toHaveAttribute('aria-valuetext', 'Not at all')
    await waitFor(() =>
      expect(asked()).toContain('/api/pantry?today=2026-10-10'),
    )
    expect(asked()).not.toContain('/api/pantry/recipe-needs')

    // A stop's name sets it too, and the slider says it
    await userEvent.click(screen.getByText('A lot'))
    expect(slider()).toHaveAttribute('aria-valuetext', 'A lot')
    expect(slider()).toHaveFocus()
    expect(await screen.findByText('All 3 at home')).toBeInTheDocument()
  })

  it.each<[string, Api]>([
    ['the pantry couldn’t load', { pantryFails: [500] }],
    ['the recipes couldn’t be checked', { recipeNeeds: [500, NEEDS] }],
  ])(
    'picks without the pantry when %s, saying so, and checks again',
    async (_case, api) => {
      renderPage(api)

      expect(await screen.findByText(UNCHECKED)).toBeInTheDocument()
      const line = screen.getByText('Picking from all 4 recipes')
      // Said with the line, as it changes
      expect(line.closest('[aria-live]')).toHaveTextContent(UNCHECKED)
      await userEvent.click(await pickButton())

      expect(plannedMeals()).toHaveLength(4)
      expect(yourMeals().queryByText(/ at home/)).not.toBeInTheDocument()
      // And under Your meals
      expect(screen.getAllByText(UNCHECKED)).toHaveLength(2)
      await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

      expect(line).toHaveFocus()
      expect(await yourMeals().findByText('All 3 at home')).toBeInTheDocument()
      expect(line).toHaveTextContent('Picking from all 4 recipes')
      expect(line).toHaveFocus()
      expect(screen.queryByText(UNCHECKED)).not.toBeInTheDocument()
      expect(screen.getByText(SERVING)).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Try again' }),
      ).not.toBeInTheDocument()

      // Counted, every recipe can still be picked: the pancakes use nothing
      // at home
      await userEvent.click(await pickButton('Pick again'))
      expect(plannedMeals()).toEqual([
        'Chili',
        'Gazpacho',
        'Pancakes',
        'Tomato Soup',
      ])
      expect(
        screen.getByText(
          'That’s every recipe you have. Add more to fill the rest.',
        ),
      ).toBeInTheDocument()
    },
  )

  it('favors the pantry on top of variety, not in place of it', async () => {
    // The same draw for each, so their weight alone decides
    jest.spyOn(Math, 'random').mockReturnValue(0.5)
    localStorage.setItem(KEY, JSON.stringify({ count: 2 }))
    // The soup, with everything at home, was had yesterday
    renderPage({
      history: [{ recipeId: 1, lastHad: '2026-10-09', times: 1 }],
    })

    await screen.findByText(SERVING)
    await userEvent.click(await pickButton())
    expect(plannedMeals()).toEqual(['Chili', 'Gazpacho'])
  })

  it('sits at Not at all and leads to the pantry while it has only what’s always here, keeping the stop chosen', async () => {
    localStorage.setItem(KEY, JSON.stringify({ pantry: 'a-lot' }))
    renderPage({ pantry: [SALT] })

    await waitFor(() => expect(slider()).toBeDisabled())
    expect(slider()).toHaveAttribute('aria-valuetext', 'Not at all')
    expect(slider()).toHaveAccessibleDescription(
      'Add what you have at home to your pantry to use this.',
    )
    expect(screen.getByRole('link', { name: 'Go to pantry' })).toHaveAttribute(
      'href',
      '/pantry?from=planner',
    )
    expect(screen.getByText('From all your recipes')).toBeVisible()
    expect(screen.queryByText('Checking your pantry')).not.toBeInTheDocument()

    await userEvent.click(await pickButton())
    expect(plannedMeals()).toHaveLength(4)
    expect(JSON.parse(localStorage.getItem(KEY) ?? '{}').pantry).toBe('a-lot')
    expect(asked()).not.toContain('/api/pantry/recipe-needs')
  })

  it('picks and swaps without the pantry offline, saying so by the picks too', async () => {
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    localStorage.setItem(
      KEY,
      JSON.stringify({
        picks: [
          { recipeId: 1, date: '2026-10-10', slot: 'dinner' },
          { recipeId: 3, date: '2026-10-11', slot: 'dinner' },
        ],
      }),
    )
    renderPage()

    const again = await pickButton('Pick again')
    expect(await yourMeals().findByText(UNCHECKED)).toBeInTheDocument()
    // And under Pick again
    expect(screen.getAllByText(UNCHECKED)).toHaveLength(2)
    expect(again).toBeEnabled()
    for (const swap of screen.getAllByRole('button', { name: /^Swap / })) {
      expect(swap).toBeEnabled()
    }
    expect(
      screen.queryByRole('button', { name: 'Try again' }),
    ).not.toBeInTheDocument()
    expect(asked()).not.toContain('/api/pantry/recipe-needs')
  })
})
