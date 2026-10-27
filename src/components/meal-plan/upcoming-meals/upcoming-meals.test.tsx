import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UpcomingMeals } from './upcoming-meals'
import { resetHouseholdState } from '@/components/household/household-state'
import { forgetPlanScope } from '@/components/plan-scope'
import { useModals } from '@/hooks/use-modals'
import {
  PlannedMealsProvider,
  useLoadPlannedMeals,
} from '@/hooks/use-planned-meals'
import { RecipesProvider, useLoadRecipes } from '@/hooks/use-recipes'
import { householdState } from '@/utils/household-fixtures'
import type { HouseholdState } from '@/schemas/household-schema'
import type { PlannedMeal } from '@/schemas/meal-plan-schema'
import type { RecipeSummary } from '@/schemas/recipe-schema'

jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))
// The address has no plan in it, which the plan switch would choose
jest.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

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
  recipesStatus?: number
  /** The household's plan, or the person's own out of a household. */
  planned?: PlannedMeal[]
  /** The person's own plan, when they're in a household. */
  mine?: PlannedMeal[]
  planStatus?: number
  removeStatus?: number
  cookStatus?: number
  /** What GET /api/household gives; it fails without. */
  household?: HouseholdState
  /** Whether the API gives the person's own plan when asked for the household's. */
  fallsBack?: boolean
}

function mockApi({
  recipes = RECIPES,
  recipesStatus = 200,
  planned = [],
  mine,
  planStatus = 200,
  removeStatus = 204,
  cookStatus = 204,
  household,
  fallsBack = false,
}: Api) {
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
    if (url === '/api/user') return reply({ recipes }, recipesStatus)
    if (url === '/api/household' && household) return reply(household)
    if (url.startsWith('/api/meal-plan?')) {
      const asked = new URL(url, 'http://test').searchParams.get('scope')
      const scope = fallsBack ? 'me' : asked
      const meals = scope === 'me' && mine ? mine : planned
      return reply({ meals, scope }, planStatus)
    }
    if (init?.method === 'DELETE') return reply({}, removeStatus)
    if (init?.method === 'PATCH') return reply({}, cookStatus)
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
}

// What was sent each time meals were marked cooked or put back
const cookRequests = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method === 'PATCH')
    .map(([, init]) => JSON.parse(String(init?.body)))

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
  localStorage.clear()
  resetHouseholdState()
  forgetPlanScope()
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
const more = (when: string) =>
  screen.findByRole('button', { name: `More for ${when}` })

// What a meal's More menu offers, once open
async function openMenu(when: string) {
  await userEvent.click(await more(when))
  return within(screen.getByRole('dialog'))
    .getAllByRole('button')
    .map(item => item.textContent)
}

// Picks from a meal's More menu
async function fromMenu(when: string, item: string) {
  await userEvent.click(await more(when))
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: item }),
  )
}

const planRequests = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.map(([url]) => String(url))
    .filter(url => url.startsWith('/api/meal-plan?'))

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
    expect(
      within(next.getByRole('list', { name: 'Tags' }))
        .getAllByRole('listitem')
        .map(tag => tag.textContent),
    ).toEqual(['indian', 'chicken'])
    expect(next.getByRole('link', { name: 'View recipe' })).toHaveAttribute(
      'href',
      '/recipes/2',
    )
    expect(
      // Breakfast is over by noon
      screen.getByText('2 meals planned through tomorrow'),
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
    expect(next.getByText(/^with/)).toHaveTextContent('with Rice')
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

    expect(await openMenu('Dinner tonight')).toEqual([
      'Mark cooked',
      'Add a dish',
      'Remove from plan',
    ])
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove from plan' }),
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

    await fromMenu('Dinner tonight', 'Remove from plan')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That meal couldn’t be removed. Try again.',
    )
    expect(
      within(upNext()).getByRole('heading', { name: 'Chicken Tikka' }),
    ).toBeInTheDocument()
    // It can be tried again
    expect(await openMenu('Dinner tonight')).toContain('Remove from plan')
  })

  it('takes one recipe off a meal with several', async () => {
    renderHome({
      planned: [
        meal(2, '2026-10-10', 'dinner'),
        meal(3, '2026-10-10', 'dinner'),
      ],
    })

    expect(await openMenu('Dinner tonight')).toEqual([
      'Mark cooked',
      'Add a dish',
      'Remove Chicken Tikka',
      'Remove Rice',
    ])
    await userEvent.click(screen.getByRole('button', { name: 'Remove Rice' }))

    await waitFor(() =>
      expect(
        screen.queryByRole('link', { name: 'Rice' }),
      ).not.toBeInTheDocument(),
    )
    expect(
      within(upNext()).getByRole('heading', { name: 'Chicken Tikka' }),
    ).toBeInTheDocument()
    // The meal is still there, so focus stays on it
    await waitFor(async () =>
      expect(await more('Dinner tonight')).toHaveFocus(),
    )
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/meal-plan/2',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  it('counts a main and a side for one dinner as one meal', async () => {
    renderHome({
      planned: [
        meal(2, '2026-10-10', 'dinner'),
        meal(3, '2026-10-10', 'dinner'),
      ],
    })

    expect(
      await screen.findByText('1 meal planned for today'),
    ).toBeInTheDocument()
  })

  it('says when everything planned is over', async () => {
    setTime(21, 30)
    renderHome({ planned: [meal(2, '2026-10-10', 'dinner')] })

    expect(
      await screen.findByText('That’s everything planned for now.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Up next' })).toBeNull()
    expect(
      screen.getByRole('heading', { name: 'Earlier today' }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/meals? planned/)).not.toBeInTheDocument()

    expect(screen.getByRole('link', { name: 'Plan meals' })).toHaveAttribute(
      'href',
      '/plan',
    )
  })

  it('moves focus on as meals come off the plan', async () => {
    renderHome({
      planned: [
        meal(2, '2026-10-10', 'dinner'),
        meal(4, '2026-10-11', 'dinner'),
      ],
    })

    await fromMenu('Dinner tonight', 'Remove from plan')
    const next = await more('Dinner tomorrow')
    await waitFor(() => expect(next).toHaveFocus())

    await fromMenu('Dinner tomorrow', 'Remove from plan')
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Meal plan' })).toHaveFocus(),
    )
  })

  describe('marking meals cooked', () => {
    it('takes the whole meal off the plan, and can put it back', async () => {
      renderHome({
        planned: [
          meal(2, '2026-10-10', 'dinner'),
          meal(3, '2026-10-10', 'dinner'),
          meal(4, '2026-10-11', 'dinner'),
        ],
      })

      await screen.findByRole('heading', { name: 'Meal plan' })
      await userEvent.click(
        within(upNext()).getByRole('button', {
          name: 'Mark cooked: Dinner tonight',
        }),
      )

      expect(
        await screen.findByText(
          'Dinner tonight is marked cooked and off the plan.',
        ),
      ).toBeInTheDocument()
      expect(within(upNext()).getByText('Dinner tomorrow')).toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: 'Rice' }),
      ).not.toBeInTheDocument()
      const undo = screen.getByRole('button', { name: 'Undo' })
      await waitFor(() => expect(undo).toHaveFocus())
      expect(cookRequests()).toEqual([
        { ids: [1, 2], cooked: true, today: '2026-10-10', scope: 'household' },
      ])

      await userEvent.click(undo)

      expect(
        await within(upNext()).findByText('Dinner tonight'),
      ).toBeInTheDocument()
      expect(screen.queryByText(/is marked cooked/)).not.toBeInTheDocument()
      await waitFor(() =>
        expect(
          within(upNext()).getByRole('button', {
            name: 'Mark cooked: Dinner tonight',
          }),
        ).toHaveFocus(),
      )
      expect(cookRequests().at(-1)).toEqual({
        ids: [1, 2],
        cooked: false,
        today: '2026-10-10',
        scope: 'household',
      })
    })

    it('marks a meal cooked from its menu, and puts focus back there', async () => {
      renderHome({
        planned: [
          meal(2, '2026-10-10', 'dinner'),
          meal(4, '2026-10-11', 'dinner'),
        ],
      })

      await fromMenu('Dinner tomorrow', 'Mark cooked')

      expect(
        await screen.findByText(
          'Dinner tomorrow is marked cooked and off the plan.',
        ),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: 'Chili' }),
      ).not.toBeInTheDocument()
      const undo = screen.getByRole('button', { name: 'Undo' })
      await waitFor(() => expect(undo).toHaveFocus())
      expect(cookRequests()).toEqual([
        { ids: [2], cooked: true, today: '2026-10-10', scope: 'household' },
      ])

      await userEvent.click(undo)

      const back = await more('Dinner tomorrow')
      await waitFor(() => expect(back).toHaveFocus())
    })

    it('keeps a meal it couldn’t mark cooked', async () => {
      renderHome({
        planned: [meal(2, '2026-10-10', 'dinner')],
        cookStatus: 500,
      })

      await screen.findByRole('heading', { name: 'Meal plan' })
      await userEvent.click(
        within(upNext()).getByRole('button', {
          name: 'Mark cooked: Dinner tonight',
        }),
      )

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That meal couldn’t be marked cooked. Try again.',
      )
      expect(
        within(upNext()).getByRole('heading', { name: 'Chicken Tikka' }),
      ).toBeInTheDocument()
    })

    it('leaves out meals cooked already', async () => {
      renderHome({
        planned: [
          { ...meal(2, '2026-10-10', 'dinner'), cookedOn: '2026-10-10' },
          meal(4, '2026-10-11', 'dinner'),
        ],
      })

      await screen.findByRole('heading', { name: 'Meal plan' })
      expect(within(upNext()).getByText('Dinner tomorrow')).toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: 'Chicken Tikka' }),
      ).not.toBeInTheDocument()
      expect(
        screen.getByText('1 meal planned through tomorrow'),
      ).toBeInTheDocument()
    })
  })

  describe('adding a dish', () => {
    it('opens the dish chooser for that meal', async () => {
      renderHome({
        planned: [
          meal(2, '2026-10-10', 'dinner'),
          meal(4, '2026-10-11', 'dinner'),
        ],
      })

      await screen.findByRole('heading', { name: 'Meal plan' })
      expect(
        within(day(/^Tomorrow/)).getByRole('button', {
          name: 'More for Dinner tomorrow',
        }),
      ).toBeInTheDocument()
      await fromMenu('Dinner tomorrow', 'Add a dish')

      expect(openModal).toHaveBeenCalledWith('AddDishModal', {
        date: '2026-10-11',
        slot: 'dinner',
      })
    })

    it('isn’t offered for a meal that’s over', async () => {
      renderHome({
        planned: [
          meal(1, '2026-10-10', 'breakfast'),
          meal(2, '2026-10-10', 'dinner'),
        ],
      })

      // It can still be marked cooked, or taken off
      expect(await openMenu('Breakfast today')).toEqual([
        'Mark cooked',
        'Remove from plan',
      ])
    })
  })

  it('leads to the planner for more meals', async () => {
    renderHome({ planned: [meal(2, '2026-10-10', 'dinner')] })

    expect(
      await screen.findByRole('link', { name: 'Plan more' }),
    ).toHaveAttribute('href', '/plan')
  })

  it('leads to the shopping list for what’s planned', async () => {
    renderHome({ planned: [meal(2, '2026-10-10', 'dinner')] })

    expect(
      await screen.findByRole('link', { name: 'Shopping list' }),
    ).toHaveAttribute('href', '/shopping-list')
  })

  describe('with nothing planned', () => {
    it('asks to plan meals', async () => {
      renderHome()

      expect(
        await screen.findByRole('heading', { name: 'Nothing planned yet' }),
      ).toBeInTheDocument()
      expect(screen.queryByRole('region', { name: 'Up next' })).toBeNull()
      // Nothing to shop for yet
      expect(
        screen.queryByRole('link', { name: 'Shopping list' }),
      ).not.toBeInTheDocument()

      expect(screen.getByRole('link', { name: 'Plan meals' })).toHaveAttribute(
        'href',
        '/plan',
      )
    })

    it('asks for a recipe first when there are none', async () => {
      renderHome({ recipes: [] })

      await userEvent.click(
        await screen.findByRole('button', { name: 'Add your first recipe' }),
      )
      expect(openModal).toHaveBeenCalledWith('RecipeModal', {})
    })
  })

  it('doesn’t call the plan empty when the recipes didn’t load', async () => {
    renderHome({
      recipesStatus: 500,
      planned: [meal(2, '2026-10-10', 'dinner')],
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your recipes couldn’t be loaded.',
    )
    expect(
      screen.queryByRole('heading', { name: 'Nothing planned yet' }),
    ).not.toBeInTheDocument()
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

  describe('in a household', () => {
    it('shows the household’s plan first, saying so under the heading', async () => {
      renderHome({
        household: IN_A_HOUSEHOLD,
        planned: [meal(2, '2026-10-10', 'dinner')],
      })

      const plan = await screen.findByRole('group', { name: 'Plan for' })
      expect(
        within(plan).getByRole('radio', { name: 'Household' }),
      ).toBeChecked()
      // A long household name wraps, rather than widening the page
      const owner = screen.getByText('For The Testers')
      expect(owner).toHaveClass('wrap-anywhere')
      expect(owner.parentElement).toHaveClass('min-w-0')
      expect(
        within(
          await screen.findByRole('region', { name: 'Up next' }),
        ).getByText('Dinner tonight'),
      ).toBeInTheDocument()
      expect(planRequests()).toEqual([
        '/api/meal-plan?from=2026-10-10&scope=household',
      ])
    })

    it('shows the person’s own plan once they choose it', async () => {
      renderHome({
        household: IN_A_HOUSEHOLD,
        planned: [meal(2, '2026-10-10', 'dinner')],
        mine: [meal(4, '2026-10-11', 'lunch')],
      })
      await screen.findByText('For The Testers')

      const justMe = screen.getByRole('radio', { name: 'Just me' })
      await userEvent.click(justMe)

      expect(await screen.findByText('Just for you')).toBeInTheDocument()
      expect(
        await within(upNext()).findByText('Lunch tomorrow'),
      ).toBeInTheDocument()
      expect(screen.getAllByRole('link', { name: 'Chili' })).not.toHaveLength(0)
      expect(
        screen.queryByRole('link', { name: 'Chicken Tikka' }),
      ).not.toBeInTheDocument()
      // The switch stays where it was, so focus does too
      expect(screen.getByRole('radio', { name: 'Just me' })).toBe(justMe)
      expect(planRequests().at(-1)).toBe(
        '/api/meal-plan?from=2026-10-10&scope=me',
      )
    })

    it('takes meals off and marks them cooked on the plan shown', async () => {
      renderHome({
        household: IN_A_HOUSEHOLD,
        planned: [
          meal(2, '2026-10-10', 'dinner'),
          meal(3, '2026-10-11', 'dinner'),
        ],
      })
      await screen.findByText('For The Testers')

      await fromMenu('Dinner tomorrow', 'Remove from plan')
      await userEvent.click(
        await within(upNext()).findByRole('button', {
          name: 'Mark cooked: Dinner tonight',
        }),
      )

      const changes = jest
        .mocked(globalThis.fetch)
        .mock.calls.filter(([, init]) => init?.body)
        .map(([url, init]) => [
          init?.method,
          url,
          JSON.parse(String(init?.body)).scope,
        ])
      expect(changes).toEqual([
        ['DELETE', '/api/meal-plan/2', 'household'],
        ['PATCH', '/api/meal-plan', 'household'],
      ])
    })

    it('offers to undo a meal marked cooked only while its plan shows', async () => {
      renderHome({
        household: IN_A_HOUSEHOLD,
        planned: [meal(2, '2026-10-10', 'dinner')],
        mine: [],
      })
      await screen.findByText('For The Testers')
      await userEvent.click(
        await within(
          await screen.findByRole('region', { name: 'Up next' }),
        ).findByRole('button', { name: 'Mark cooked: Dinner tonight' }),
      )
      expect(
        await screen.findByRole('button', { name: 'Undo' }),
      ).toBeInTheDocument()

      await userEvent.click(screen.getByRole('radio', { name: 'Just me' }))
      await screen.findByText('Just for you')
      await screen.findByRole('heading', { name: 'Nothing planned yet' })

      expect(
        screen.queryByRole('button', { name: 'Undo' }),
      ).not.toBeInTheDocument()
    })

    it('hides the switch when the household’s plan comes back as their own', async () => {
      renderHome({
        household: IN_A_HOUSEHOLD,
        fallsBack: true,
        planned: [meal(2, '2026-10-10', 'dinner')],
      })

      expect(
        within(
          await screen.findByRole('region', { name: 'Up next' }),
        ).getByText('Dinner tonight'),
      ).toBeInTheDocument()
      expect(screen.queryByRole('group', { name: 'Plan for' })).toBeNull()
      expect(screen.queryByText('For The Testers')).toBeNull()
    })

    it('has no switch out of a household', async () => {
      renderHome({
        household: householdState(),
        fallsBack: true,
        planned: [meal(2, '2026-10-10', 'dinner')],
      })

      expect(
        within(
          await screen.findByRole('region', { name: 'Up next' }),
        ).getByText('Dinner tonight'),
      ).toBeInTheDocument()
      expect(screen.queryByRole('group', { name: 'Plan for' })).toBeNull()
      expect(screen.queryByText('Just for you')).toBeNull()
    })
  })
})
