import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { redirect, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { PlanMealsPage } from './plan-meals-page'
import { ModalProvider } from '@/components/modals/modal-provider'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { useLoadPlannedMeals } from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import { householdState } from '@/utils/household-fixtures'
import type {
  HouseholdState,
  PlannedMeal,
  RecentMeal,
  RecipeSummary,
} from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
// The address has no plan in it, which the plan switch would choose
jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
  usePathname: () => '/plan',
  useRouter: jest.fn(),
  useSearchParams: () => new URLSearchParams(),
}))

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
  recipe(1, 'Tomato Soup', ['soup', 'dinner']),
  recipe(2, 'Pancakes', ['breakfast']),
  recipe(3, 'Chili', ['dinner']),
  recipe(4, 'Gazpacho', ['soup', 'summer']),
]

// Saturday, October 10, 2026 at 9am
const NOW = new Date(2026, 9, 10, 9)

type Api = {
  recipes?: RecipeSummary[]
  planned?: PlannedMeal[]
  /** What was had before today. */
  history?: RecentMeal[]
  fail?: boolean
  /** Recipes deleted elsewhere once the first list has loaded. */
  deleted?: number[]
  /** The person's own meals, when they're in a household. */
  mine?: PlannedMeal[]
  /** What GET /api/household gives; it fails without. */
  household?: HouseholdState
}

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

// What adding the meals in `body` to the plan answers: refused when one is
// for a recipe `deleted` elsewhere, or else the meals as saved
function saved(body: BodyInit | null | undefined, deleted: number[]) {
  const { meals } = JSON.parse(String(body))
  if (meals.some((meal: PlannedMeal) => deleted.includes(meal.recipeId))) {
    return json({ error: 'NOT_FOUND', message: 'Gone' }, 404)
  }
  return json(
    {
      meals: meals.map((meal: object, index: number) => ({
        id: 100 + index,
        ...meal,
      })),
    },
    201,
  )
}

function mockApi({
  recipes = RECIPES,
  planned = [],
  history = [],
  fail = false,
  deleted = [],
  mine,
  household,
}: Api) {
  let loads = 0
  const fetchMock = jest.fn((url: string, init?: RequestInit) => {
    if (url === '/api/user') {
      loads++
      return json({
        recipes:
          loads === 1
            ? recipes
            : recipes.filter(recipe => !deleted.includes(recipe.id)),
      })
    }
    if (url.startsWith('/api/meal-plan/history?')) {
      return json({ recipes: history })
    }
    if (url === '/api/household' && household) return json(household)
    // Nothing at home, so the pantry doesn't count; planning from it has
    // its own test
    if (url.startsWith('/api/pantry?')) return json({ items: [], scope: 'me' })
    if (url.startsWith('/api/meal-plan?')) {
      const scope = new URL(url, 'https://test').searchParams.get('scope')
      return json({ meals: scope === 'me' && mine ? mine : planned, scope })
    }
    if (url === '/api/meal-plan' && init?.method === 'POST') {
      return fail
        ? json({ error: 'OOPS', message: 'Database down' }, 500)
        : saved(init.body, deleted)
    }
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  })
  globalThis.fetch = fetchMock as never
  return fetchMock
}

// The page with the recipes and the plan loading, as the app's providers do
function Loaded() {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  return <PlanMealsPage />
}

function renderPage(api: Api = {}) {
  const fetchMock = mockApi(api)
  const view = render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <ModalProvider>
          <Loaded />
        </ModalProvider>
      </PlannedMealsProvider>
    </RecipesProvider>,
  )
  return { ...view, fetchMock }
}

// Adding to the plan waits until the returned function is called
function holdPosts() {
  const answer = globalThis.fetch
  let release: VoidFunction | undefined
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) =>
    init?.method === 'POST'
      ? new Promise(resolve => {
          release = () => resolve(answer(url, init))
        })
      : answer(url, init),
  ) as never
  return () => release?.()
}

// A to Z, for the recipe titles links show
const byText = (a: string | null, b: string | null) =>
  String(a).localeCompare(String(b))

function plannedMeals() {
  return within(screen.getByRole('region', { name: 'Your meals' }))
    .queryAllByRole('link')
    .map(link => link.textContent)
    .toSorted(byText)
}

const tagGroup = (name: RegExp) => within(screen.getByRole('group', { name }))
const included = () => tagGroup(/Only recipes tagged/)
const skipped = () => tagGroup(/Skip recipes tagged/)

// The tags a tag list shows, in order
const tagsIn = (group: ReturnType<typeof included>) =>
  group.queryAllByRole('button').map(button => button.textContent)

const dayOf = (title: string) =>
  screen.getByRole('combobox', { name: `Day for ${title}` })
const mealOf = (title: string) =>
  screen.getByRole('combobox', { name: `Meal for ${title}` })

async function setCount(count: number) {
  const input = screen.getByRole('spinbutton', { name: 'How many meals?' })
  await userEvent.clear(input)
  await userEvent.type(input, String(count))
}

// Once the pantry's loaded, picking no longer waits for it
async function pickButton() {
  const button = await screen.findByRole('button', { name: 'Pick meals' })
  await waitFor(() => expect(button).toBeEnabled())
  return button
}

// What a pick's row says about when it was last had
const noteFor = (title: string) => {
  const row = screen.getByRole('link', { name: title }).closest('li')
  return within(row as HTMLElement).queryByText(/^You had it/)?.textContent
}

const push = jest.fn()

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
  jest.mocked(useRouter).mockReturnValue({ push } as never)
})

afterEach(() => {
  jest.useRealTimers()
})

const addedTo = (fetchMock: jest.Mock) =>
  fetchMock.mock.calls
    .filter(([url, init]) => url === '/api/meal-plan' && init?.method)
    .map(([, init]) => JSON.parse(String(init.body)).scope)

describe('components/plan-meals', () => {
  describe('tags', () => {
    it('picks meals only from recipes with the chosen tags', async () => {
      renderPage()

      await pickButton()
      await userEvent.click(included().getByRole('button', { name: 'soup' }))
      expect(screen.getByText('2 of 4 recipes match')).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

      expect(plannedMeals()).toEqual(['Gazpacho', 'Tomato Soup'])
      expect(
        screen.getByText(
          'That’s every recipe that matches. Loosen the tag filters or add recipes to fill the rest.',
        ),
      ).toBeInTheDocument()
    })

    it('can require every chosen tag', async () => {
      renderPage()

      await pickButton()
      await userEvent.click(included().getByRole('button', { name: 'soup' }))
      await userEvent.click(included().getByRole('button', { name: 'dinner' }))
      expect(screen.getByText('3 of 4 recipes match')).toBeInTheDocument()

      await userEvent.click(
        screen.getByRole('switch', {
          name: 'Only recipes with every chosen tag',
        }),
      )
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

      expect(plannedMeals()).toEqual(['Tomato Soup'])
    })

    it('leaves out recipes with skipped tags', async () => {
      renderPage()

      await pickButton()
      await userEvent.click(skipped().getByRole('button', { name: 'soup' }))
      expect(screen.getByText('2 of 4 recipes match')).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

      expect(plannedMeals()).toEqual(['Chili', 'Pancakes'])
    })

    it('skips tags on top of the chosen ones', async () => {
      renderPage()

      await pickButton()
      await userEvent.click(included().getByRole('button', { name: 'dinner' }))
      await userEvent.click(skipped().getByRole('button', { name: 'soup' }))
      expect(screen.getByText('1 of 4 recipes matches')).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

      expect(plannedMeals()).toEqual(['Chili'])
    })

    it('can’t pick when no recipe matches', async () => {
      renderPage()

      await pickButton()
      await userEvent.click(included().getByRole('button', { name: 'summer' }))
      await userEvent.click(skipped().getByRole('button', { name: 'soup' }))

      expect(
        screen.getByText('No recipes match these tags'),
      ).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Pick meals' })).toBeDisabled()
    })

    it('moves a tag between chosen and skipped', async () => {
      renderPage()

      await pickButton()
      const chosen = included().getByRole('button', { name: 'soup' })
      const skip = skipped().getByRole('button', { name: 'soup' })

      await userEvent.click(chosen)
      await userEvent.click(skip)
      expect(chosen).toHaveAttribute('aria-pressed', 'false')
      expect(skip).toHaveAttribute('aria-pressed', 'true')

      await userEvent.click(chosen)
      expect(chosen).toHaveAttribute('aria-pressed', 'true')
      expect(skip).toHaveAttribute('aria-pressed', 'false')
    })

    it('lists the tags A to Z, and keeps them in place as they’re chosen', async () => {
      renderPage()

      await pickButton()
      const aToZ = ['breakfast', 'dinner', 'soup', 'summer']
      expect(tagsIn(included())).toEqual(aToZ)
      expect(tagsIn(skipped())).toEqual(aToZ)

      await userEvent.click(included().getByRole('button', { name: 'summer' }))
      await userEvent.click(skipped().getByRole('button', { name: 'dinner' }))

      expect(tagsIn(included())).toEqual(aToZ)
      expect(tagsIn(skipped())).toEqual(aToZ)
    })

    it('shows the most used tags, and the rest on request', async () => {
      const many = Array.from({ length: 14 }, (_, index) =>
        recipe(10 + index, `Recipe ${index}`, [
          `tag ${String(index).padStart(2, '0')}`,
          ...(index < 3 ? ['dinner'] : []),
        ]),
      )
      renderPage({ recipes: many })

      await pickButton()
      const more = included().getByRole('button', { name: 'All 15 tags' })
      expect(
        included().getByRole('button', { name: 'dinner' }),
      ).toBeInTheDocument()
      expect(
        included().queryByRole('button', { name: 'tag 13' }),
      ).not.toBeInTheDocument()

      await userEvent.click(more)
      await userEvent.click(included().getByRole('button', { name: 'tag 13' }))
      await userEvent.click(
        included().getByRole('button', { name: 'Fewer tags' }),
      )

      // A chosen tag stays in view
      expect(
        included().getByRole('button', { name: 'tag 13' }),
      ).toHaveAttribute('aria-pressed', 'true')
      // The other list still keeps it tucked away
      expect(
        skipped().queryByRole('button', { name: 'tag 13' }),
      ).not.toBeInTheDocument()
    })
  })

  describe('finding tags', () => {
    // More tags than are shown at first, so there's a search
    const MANY = [
      ...Array.from({ length: 14 }, (_, index) =>
        recipe(10 + index, `Recipe ${index}`, [
          `tag ${String(index).padStart(2, '0')}`,
        ]),
      ),
      recipe(30, 'Wings', ['spicy chicken']),
      recipe(31, 'Roast', ['chicken']),
    ]

    it('isn’t needed when every tag is shown', async () => {
      renderPage()

      await pickButton()

      expect(
        screen.queryByRole('searchbox', { name: 'Find a tag' }),
      ).not.toBeInTheDocument()
    })

    it('narrows both lists to the tags searched for', async () => {
      renderPage({ recipes: MANY })

      await pickButton()
      const search = screen.getByRole('searchbox', { name: 'Find a tag' })
      await userEvent.type(search, 'CHICK')

      // The ones starting with it come first
      expect(tagsIn(included())).toEqual(['chicken', 'spicy chicken'])
      expect(tagsIn(skipped())).toEqual(['chicken', 'spicy chicken'])

      await userEvent.click(included().getByRole('button', { name: 'chicken' }))
      await userEvent.clear(search)
      await userEvent.type(search, 'tag 1')

      // A chosen tag stays in view
      expect(tagsIn(included())).toEqual([
        'tag 10',
        'tag 11',
        'tag 12',
        'tag 13',
        'chicken',
      ])
      expect(screen.getByText('1 of 16 recipes matches')).toBeInTheDocument()

      await userEvent.clear(search)
      await userEvent.type(search, 'tofu')
      expect(screen.getByText('No tags match “tofu”.')).toBeInTheDocument()
    })

    it('clears the search on Escape', async () => {
      renderPage({ recipes: MANY })
      const search = await screen.findByRole('searchbox', {
        name: 'Find a tag',
      })
      await userEvent.type(search, 'chick')

      await userEvent.keyboard('{Escape}')

      expect(search).toHaveValue('')
      expect(tagsIn(included())).toContain('All 16 tags')
    })
  })

  describe('picking', () => {
    it('picks the number of meals asked for', async () => {
      renderPage()

      await pickButton()
      await setCount(3)
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

      expect(plannedMeals()).toHaveLength(3)
      expect(screen.getByRole('button', { name: 'Pick again' })).toBeEnabled()
    })

    it('keeps the count within what it can plan', async () => {
      renderPage()

      await pickButton()
      await setCount(30)

      expect(
        screen.getByRole('spinbutton', { name: 'How many meals?' }),
      ).toHaveValue(21)
    })

    it('swaps or removes a single meal, keeping when it’s for', async () => {
      renderPage()

      await pickButton()
      await userEvent.click(included().getByRole('button', { name: 'dinner' }))
      await setCount(1)
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
      const [first] = plannedMeals()

      await userEvent.click(
        screen.getByRole('button', {
          name: `Swap ${first} for another recipe`,
        }),
      )
      const [second] = plannedMeals()
      expect([first, second].toSorted(byText)).toEqual(['Chili', 'Tomato Soup'])
      expect(dayOf(second as string)).toHaveValue('2026-10-10')
      expect(mealOf(second as string)).toHaveValue('dinner')

      await userEvent.click(
        screen.getByRole('button', { name: `Remove ${second}` }),
      )
      expect(plannedMeals()).toEqual([])
    })

    it('keeps focus in the list as meals are swapped and removed', async () => {
      renderPage()

      await pickButton()
      await setCount(3)
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
      const removeButtons = () =>
        screen.getAllByRole('button', { name: /^Remove / })

      const swapButton = screen.getAllByRole('button', { name: /^Swap / })[0]
      await userEvent.click(swapButton)
      expect(swapButton).toHaveFocus()

      // Removing a meal moves focus to the next one
      const [, second, third] = removeButtons()
      const thirdLabel = third.getAttribute('aria-label')
      await userEvent.click(second)
      expect(removeButtons()).toHaveLength(2)
      expect(document.activeElement).toHaveAttribute('aria-label', thirdLabel)

      // ...or to the one before, at the end of the list
      const [first, last] = removeButtons()
      await userEvent.click(last)
      expect(first).toHaveFocus()

      await userEvent.click(first)
      expect(screen.getByRole('button', { name: 'Pick meals' })).toHaveFocus()
    })

    describe('for variety', () => {
      afterEach(() => {
        jest.restoreAllMocks()
      })

      it('favors recipes not had lately, saying when a pick was', async () => {
        // The same draw for each, so their weight alone decides
        jest.spyOn(Math, 'random').mockReturnValue(0.5)
        renderPage({
          history: [{ recipeId: 3, lastHad: '2026-10-07', times: 1 }],
        })

        await pickButton()
        await setCount(3)
        await userEvent.click(
          screen.getByRole('button', { name: 'Pick meals' }),
        )
        expect(plannedMeals()).toEqual(['Gazpacho', 'Pancakes', 'Tomato Soup'])
        expect(screen.queryByText(/You had it/)).not.toBeInTheDocument()

        // With nothing else left, it's picked after all
        await setCount(4)
        await userEvent.click(
          screen.getByRole('button', { name: 'Pick again' }),
        )
        expect(plannedMeals()).toContain('Chili')
        expect(screen.getByText('You had it 3 days ago')).toBeInTheDocument()
      })

      it('counts in weeks once a pick was had a week or more ago', async () => {
        renderPage({
          history: [
            { recipeId: 1, lastHad: '2026-09-30', times: 1 },
            { recipeId: 2, lastHad: '2026-09-26', times: 1 },
            { recipeId: 3, lastHad: '2026-09-19', times: 1 },
            { recipeId: 4, lastHad: '2026-09-12', times: 1 },
          ],
        })

        await userEvent.click(await pickButton())

        expect(noteFor('Tomato Soup')).toBe('You had it last week')
        expect(noteFor('Pancakes')).toBe('You had it 2 weeks ago')
        expect(noteFor('Chili')).toBe('You had it 3 weeks ago')
        // Four weeks on, it's as good as new
        expect(noteFor('Gazpacho')).toBeUndefined()
      })

      it('says when a pick is on the plan already', async () => {
        renderPage({
          planned: [
            { id: 9, recipeId: 2, date: '2026-10-12', slot: 'breakfast' },
          ],
        })

        await pickButton()
        await userEvent.click(
          screen.getByRole('button', { name: 'Pick meals' }),
        )

        expect(
          screen.getByText('It’s on your plan for Mon, Oct 12 too'),
        ).toBeInTheDocument()
      })
    })

    it('only says it ran out when the picks hold every match', async () => {
      renderPage()

      await pickButton()
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
      expect(plannedMeals()).toHaveLength(4)
      expect(
        screen.getByText(
          'That’s every recipe you have. Add more to fill the rest.',
        ),
      ).toBeInTheDocument()

      await userEvent.click(included().getByRole('button', { name: 'soup' }))
      expect(screen.queryByText(/That’s every recipe/)).not.toBeInTheDocument()
    })
  })

  describe('scheduling', () => {
    it('plans dinners from today, skipping ones already planned', async () => {
      renderPage({
        planned: [{ id: 9, recipeId: 2, date: '2026-10-11', slot: 'dinner' }],
      })

      await pickButton()
      await setCount(3)
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

      const days = screen
        .getAllByRole('combobox', { name: /^Day for/ })
        .map(select => (select as HTMLSelectElement).value)
      expect(days).toEqual(['2026-10-10', '2026-10-12', '2026-10-13'])
      for (const select of screen.getAllByRole('combobox', {
        name: /^Meal for/,
      })) {
        expect(select).toHaveValue('dinner')
      }
    })

    it('skips a meal cooked already, which is off the plan', async () => {
      renderPage({
        planned: [
          {
            id: 9,
            recipeId: 2,
            date: '2026-10-10',
            slot: 'dinner',
            cookedOn: '2026-10-10',
          },
        ],
      })

      await pickButton()
      await setCount(2)
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

      const days = screen
        .getAllByRole('combobox', { name: /^Day for/ })
        .map(select => (select as HTMLSelectElement).value)
      expect(days).toEqual(['2026-10-11', '2026-10-12'])
      // Nor is it planned for anything still to come
      expect(
        screen.queryByText(/It’s on your plan for/),
      ).not.toBeInTheDocument()
    })

    it('fills other meals of the day, from a later day', async () => {
      renderPage()

      await pickButton()
      await setCount(2)
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

      await userEvent.click(screen.getByRole('button', { name: 'Lunch' }))
      await userEvent.click(screen.getByRole('button', { name: 'Dinner' }))
      await userEvent.selectOptions(
        screen.getByRole('combobox', { name: 'Starting' }),
        'Mon, Oct 12',
      )

      const times = screen
        .getAllByRole('combobox', { name: /^(Day|Meal) for/ })
        .map(select => (select as HTMLSelectElement).value)
      expect(times).toEqual(['2026-10-12', 'lunch', '2026-10-13', 'lunch'])
      // There's always a meal of the day to fill
      expect(screen.getByRole('button', { name: 'Lunch' })).toBeDisabled()
    })

    it('skips meals that are already over today', async () => {
      jest.setSystemTime(new Date(2026, 9, 10, 21, 30))
      renderPage()

      await pickButton()
      await setCount(1)
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

      const [title] = plannedMeals()
      expect(dayOf(title as string)).toHaveValue('2026-10-11')
    })

    it('moves one meal to another day and meal', async () => {
      renderPage({
        planned: [{ id: 9, recipeId: 2, date: '2026-10-11', slot: 'lunch' }],
      })

      await pickButton()
      await userEvent.click(included().getByRole('button', { name: 'soup' }))
      await setCount(1)
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
      const [title] = plannedMeals() as string[]

      await userEvent.selectOptions(dayOf(title), 'Tomorrow, Oct 11')
      await userEvent.selectOptions(mealOf(title), 'Lunch')

      expect(dayOf(title)).toHaveValue('2026-10-11')
      expect(mealOf(title)).toHaveValue('lunch')
      expect(
        screen.getByText('Also planned for this meal: Pancakes'),
      ).toBeInTheDocument()
    })
  })

  describe('adding to the plan', () => {
    it('adds the meals, then shows what’s coming up', async () => {
      const { fetchMock } = renderPage()

      await pickButton()
      await userEvent.click(included().getByRole('button', { name: 'soup' }))
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
      await userEvent.click(
        screen.getByRole('button', { name: 'Add 2 meals to plan' }),
      )

      const [, init] = fetchMock.mock.calls.find(
        ([url, options]) =>
          url === '/api/meal-plan' && options?.method === 'POST',
      ) as [string, RequestInit]
      const { meals } = JSON.parse(String(init.body))
      expect(meals).toEqual(
        expect.arrayContaining([
          { recipeId: expect.any(Number), date: '2026-10-10', slot: 'dinner' },
          { recipeId: expect.any(Number), date: '2026-10-11', slot: 'dinner' },
        ]),
      )
      expect(
        meals.map((meal: PlannedMeal) => meal.recipeId).toSorted(),
      ).toEqual([1, 4])
      expect(push).toHaveBeenCalledWith('/')
      // The picks are on the plan now, so the planner starts afresh
      expect(plannedMeals()).toEqual([])
      expect(
        JSON.parse(localStorage.getItem('feast-planner:meal-plan:1') ?? '{}')
          .picks,
      ).toEqual([])
    })

    it('starts afresh the next time the page opens', async () => {
      const { unmount } = renderPage()
      await userEvent.click(await pickButton())
      await userEvent.click(
        screen.getByRole('button', { name: 'Add 4 meals to plan' }),
      )
      await waitFor(() => expect(push).toHaveBeenCalledWith('/'))
      unmount()

      renderPage()

      expect(await pickButton()).toBeEnabled()
      expect(plannedMeals()).toEqual([])
    })

    it('holds the picks still while adding them', async () => {
      renderPage()
      await pickButton()
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
      const release = holdPosts()

      await userEvent.click(
        screen.getByRole('button', { name: 'Add 4 meals to plan' }),
      )

      const pickAgain = screen.getByRole('button', { name: 'Pick again' })
      expect(pickAgain.closest('[inert]')).not.toBeNull()
      expect(screen.getByRole('button', { name: 'Clear' })).toBeDisabled()
      release()
      await waitFor(() => expect(push).toHaveBeenCalledWith('/'))
    })

    it('leaves you where you went when you leave while adding', async () => {
      const { unmount } = renderPage()
      await userEvent.click(await pickButton())
      const release = holdPosts()
      await userEvent.click(
        screen.getByRole('button', { name: 'Add 4 meals to plan' }),
      )

      // Off to another page before the meals are added
      unmount()
      release()

      // The meals were added, so the picks go even though the page has
      await waitFor(() =>
        expect(
          JSON.parse(localStorage.getItem('feast-planner:meal-plan:1') ?? '{}')
            .picks,
        ).toEqual([]),
      )
      expect(push).not.toHaveBeenCalled()
    })

    it('takes out recipes deleted elsewhere', async () => {
      renderPage({ deleted: [2] })

      await pickButton()
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
      await userEvent.click(
        screen.getByRole('button', { name: 'Add 4 meals to plan' }),
      )

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Some of these recipes have been deleted, so they’re taken out.',
      )
      await waitFor(() =>
        expect(plannedMeals()).toEqual(['Chili', 'Gazpacho', 'Tomato Soup']),
      )
      expect(
        screen.getByRole('button', { name: 'Add 3 meals to plan' }),
      ).toBeEnabled()
    })

    it('keeps the picks when they can’t be added', async () => {
      renderPage({ fail: true })

      await pickButton()
      await setCount(1)
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
      await userEvent.click(
        screen.getByRole('button', { name: 'Add 1 meal to plan' }),
      )

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Your meals couldn’t be added. Try again.',
      )
      expect(plannedMeals()).toHaveLength(1)
      expect(
        screen.getByRole('button', { name: 'Add 1 meal to plan' }),
      ).toBeEnabled()
      expect(push).not.toHaveBeenCalled()
    })

    it('clears the picks, then goes back to picking', async () => {
      renderPage()

      await pickButton()
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
      await userEvent.click(screen.getByRole('button', { name: 'Clear' }))

      expect(plannedMeals()).toEqual([])
      expect(
        screen.queryByRole('button', { name: /to plan$/ }),
      ).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Pick meals' })).toHaveFocus()
    })
  })

  describe('remembering', () => {
    it('remembers the picks the next time it opens', async () => {
      const { unmount } = renderPage()
      await pickButton()
      await setCount(2)
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
      const picked = plannedMeals()
      unmount()

      renderPage()

      await screen.findByRole('button', { name: 'Pick again' })
      expect(plannedMeals()).toEqual(picked)
      expect(
        screen.getByRole('spinbutton', { name: 'How many meals?' }),
      ).toHaveValue(2)
    })

    it('moves picks for meals already over to the next of the same kind', async () => {
      jest.setSystemTime(new Date(2026, 9, 10, 12))
      localStorage.setItem(
        'feast-planner:meal-plan:1',
        JSON.stringify({
          count: 3,
          slots: ['dinner'],
          picks: [
            { recipeId: 2, date: '2026-10-10', slot: 'breakfast' },
            { recipeId: 3, date: '2026-10-12', slot: 'lunch' },
            { recipeId: 1, date: '2026-10-10', slot: 'dinner' },
          ],
        }),
      )
      renderPage({
        planned: [
          { id: 9, recipeId: 4, date: '2026-10-11', slot: 'breakfast' },
        ],
      })

      await screen.findByRole('button', { name: 'Pick again' })

      // Tomorrow's breakfast is planned, so Monday's is the next one open
      expect(dayOf('Pancakes')).toHaveValue('2026-10-12')
      expect(mealOf('Pancakes')).toHaveValue('breakfast')
      // Meals still to come keep the times they were given
      expect(dayOf('Chili')).toHaveValue('2026-10-12')
      expect(mealOf('Chili')).toHaveValue('lunch')
      expect(dayOf('Tomato Soup')).toHaveValue('2026-10-10')
    })

    it('keeps the picks for this visit when storage is blocked', async () => {
      const setItem = jest
        .spyOn(Storage.prototype, 'setItem')
        .mockImplementation(() => {
          throw new Error('Storage is blocked')
        })
      const { unmount } = renderPage()
      await userEvent.click(await pickButton())
      const picked = plannedMeals()
      unmount()

      renderPage()

      await screen.findByRole('button', { name: 'Pick again' })
      expect(plannedMeals()).toEqual(picked)

      // Storage works again: clearing saves there, and the kept copy goes
      setItem.mockRestore()
      await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
    })

    it('moves picks left from an earlier day to the days ahead', async () => {
      localStorage.setItem(
        'feast-planner:meal-plan:1',
        JSON.stringify({
          count: 2,
          slots: ['dinner'],
          picks: [
            { recipeId: 3, date: '2026-10-08', slot: 'dinner' },
            { recipeId: 1, date: '2026-10-09', slot: 'dinner' },
          ],
        }),
      )
      renderPage()

      await screen.findByRole('button', { name: 'Pick again' })

      expect(dayOf('Chili')).toHaveValue('2026-10-10')
      expect(dayOf('Tomato Soup')).toHaveValue('2026-10-11')
    })

    it('keeps what it can from a plan saved by an older version', async () => {
      localStorage.setItem(
        'feast-planner:meal-plan:1',
        JSON.stringify({
          count: 3,
          tags: ['soup'],
          match: 'any',
          mealIds: [1],
          start: 'someday',
        }),
      )
      renderPage()

      await pickButton()

      expect(
        screen.getByRole('spinbutton', { name: 'How many meals?' }),
      ).toHaveValue(3)
      expect(included().getByRole('button', { name: 'soup' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
    })

    it('keeps a separate plan for each person', async () => {
      const { unmount } = renderPage()
      await pickButton()
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
      unmount()

      jest.mocked(useSession).mockReturnValue({
        data: { user: { id: 2 }, expires: '' },
        status: 'authenticated',
        update: jest.fn(),
      })
      renderPage()

      await pickButton()
      expect(plannedMeals()).toEqual([])
      expect(
        JSON.parse(localStorage.getItem('feast-planner:meal-plan:1') ?? '{}')
          .picks,
      ).toHaveLength(4)
    })
  })

  it('asks for recipes when there are none yet', async () => {
    renderPage({ recipes: [] })

    expect(
      await screen.findByText(/Save a few recipes first/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Add a recipe' }),
    ).toBeInTheDocument()
  })

  describe('the page', () => {
    it('waits for the recipes and the plan', async () => {
      renderPage()

      expect(screen.getByRole('status')).toBeInTheDocument()
      expect(
        await screen.findByRole('heading', { name: 'Plan meals', level: 1 }),
      ).toBeInTheDocument()
      expect(screen.getByText('Nothing picked yet')).toBeInTheDocument()
      expect(
        screen.queryByRole('region', { name: 'Picked meals' }),
      ).not.toBeInTheDocument()
    })

    it('leads to the pantry, which links back to it', async () => {
      renderPage()

      expect(
        await screen.findByRole('link', { name: 'Your pantry' }),
      ).toHaveAttribute('href', '/pantry?from=planner')
    })

    it('sends people signed out to the home page', () => {
      jest
        .mocked(useSession)
        .mockReturnValue({ status: 'unauthenticated' } as never)

      renderPage()

      expect(redirect).toHaveBeenCalledWith('/')
    })
  })

  describe('the bar of picks', () => {
    it('shows how many are picked, and when', async () => {
      renderPage()
      await pickButton()
      await setCount(2)
      await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

      const bar = within(screen.getByRole('region', { name: 'Picked meals' }))
      expect(bar.getByText('2 meals picked')).toBeInTheDocument()
      expect(
        bar.getByText('Today, Oct 10 to Tomorrow, Oct 11'),
      ).toBeInTheDocument()
      expect(
        bar.getByRole('button', { name: 'Add 2 meals to plan' }),
      ).toBeEnabled()
      // The same dates head the list
      expect(
        within(screen.getByRole('region', { name: 'Your meals' })).getByText(
          'Today, Oct 10 to Tomorrow, Oct 11',
        ),
      ).toBeInTheDocument()

      await userEvent.click(
        screen.getAllByRole('button', { name: /^Remove / })[1],
      )

      expect(bar.getByText('1 meal picked')).toBeInTheDocument()
      expect(bar.getByText('Today, Oct 10')).toBeInTheDocument()
    })
  })

  describe('on phones', () => {
    it('sums up what to pick, with the settings a tap away', async () => {
      renderPage()
      const change = await screen.findByRole('button', { name: 'Change' })
      // eslint-disable-next-line unicorn/prefer-query-selector -- React's ids aren't CSS selectors
      const settings = document.getElementById(
        change.getAttribute('aria-controls') ?? '',
      )

      expect(change).toHaveAttribute('aria-expanded', 'false')
      expect(settings).toHaveClass('max-lg:hidden')
      expect(screen.getByText('7 dinners from today')).toBeInTheDocument()
      // Once the pantry's loaded with nothing in it
      expect(
        await screen.findByText('From all your recipes'),
      ).toBeInTheDocument()

      await userEvent.click(change)

      expect(change).toHaveAttribute('aria-expanded', 'true')
      expect(change).toHaveTextContent('Done')
      expect(settings).not.toHaveClass('max-lg:hidden')
      expect(screen.queryByText('7 dinners from today')).not.toBeInTheDocument()

      // What's changed shows once they're folded away again
      await setCount(3)
      await userEvent.click(screen.getByRole('button', { name: 'Lunch' }))
      await userEvent.selectOptions(
        screen.getByRole('combobox', { name: 'Starting' }),
        'Mon, Oct 12',
      )
      await userEvent.click(included().getByRole('button', { name: 'soup' }))
      await userEvent.click(skipped().getByRole('button', { name: 'summer' }))
      await userEvent.click(change)

      expect(
        screen.getByText('3 meals for lunch and dinner from Mon, Oct 12'),
      ).toBeInTheDocument()
      expect(
        screen.getByText('Tagged soup, skipping summer'),
      ).toBeInTheDocument()

      await userEvent.click(change)
      await setCount(1)
      await userEvent.click(screen.getByRole('button', { name: 'Dinner' }))
      await userEvent.selectOptions(
        screen.getByRole('combobox', { name: 'Starting' }),
        'Tomorrow, Oct 11',
      )
      await userEvent.click(change)

      expect(screen.getByText('1 lunch from tomorrow')).toBeInTheDocument()
    })
  })

  describe('in a household', () => {
    const IN_A_HOUSEHOLD = householdState({
      household: {
        id: 7,
        name: 'The Testers',
        displayName: 'The Testers',
        members: [],
        invites: [],
        youOwn: true,
        full: false,
      },
    })
    it('plans for the household first, saying so under the heading', async () => {
      const { fetchMock } = renderPage({ household: IN_A_HOUSEHOLD })

      // A long household name wraps, rather than widening the page
      expect(await screen.findByText('For The Testers')).toHaveClass(
        'wrap-anywhere',
      )
      expect(screen.getByRole('radio', { name: 'Household' })).toBeChecked()
      await setCount(1)
      await userEvent.click(await pickButton())
      await userEvent.click(
        screen.getByRole('button', { name: 'Add 1 meal to plan' }),
      )

      await waitFor(() => expect(push).toHaveBeenCalledWith('/'))
      expect(addedTo(fetchMock)).toEqual(['household'])
    })

    it('plans around the person’s own meals, and adds to them, once they choose their own plan', async () => {
      const { fetchMock } = renderPage({
        household: IN_A_HOUSEHOLD,
        planned: [{ id: 50, recipeId: 2, date: '2026-10-10', slot: 'dinner' }],
        mine: [{ id: 60, recipeId: 3, date: '2026-10-10', slot: 'dinner' }],
      })
      await screen.findByText('For The Testers')

      await userEvent.click(screen.getByRole('radio', { name: 'Just me' }))
      expect(await screen.findByText('Just for you')).toBeInTheDocument()
      await setCount(1)
      await userEvent.click(await pickButton())
      // Tonight's dinner is taken on their own plan, so the pick goes after it
      expect(dayOf(plannedMeals()[0])).toHaveDisplayValue('Tomorrow, Oct 11')
      await userEvent.click(
        screen.getByRole('button', { name: 'Add 1 meal to plan' }),
      )

      await waitFor(() => expect(push).toHaveBeenCalledWith('/'))
      expect(addedTo(fetchMock)).toEqual(['me'])
    })

    it('says whose another member’s recipe is', async () => {
      renderPage({
        recipes: [{ ...recipe(1, 'Tomato Soup', ['soup']), addedBy: 'Sam' }],
      })
      const pick = await pickButton()
      await setCount(1)
      await userEvent.click(pick)

      const row = screen
        .getByRole('link', { name: 'Tomato Soup' })
        .closest('li')
      expect(within(row as HTMLElement).getByText('Sam’s')).toBeInTheDocument()
    })
  })
})
