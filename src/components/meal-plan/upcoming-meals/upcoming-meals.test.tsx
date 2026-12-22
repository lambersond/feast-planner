import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UpcomingMeals } from './upcoming-meals'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { useModals } from '@/hooks/use-modals'
import { useLoadPlannedMeals, useMealHistory } from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import { householdState } from '@/utils/household-fixtures'
import {
  screenIsWide,
  stubPointerEvents,
  swipe,
} from '@/utils/swipe-test-utils'
import type {
  HouseholdState,
  PlannedMeal,
  RecentMeal,
  RecipeSummary,
} from '@/schemas/types'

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
  /** The plan's meals of days before today, asked for by the days they're on. */
  past?: PlannedMeal[]
  /** The person's own meals of days before today, when they're in a household. */
  pastMine?: PlannedMeal[]
  /** Holds back the days before today until it settles. */
  pastHeld?: Promise<void>
  planStatus?: number
  removeStatus?: number
  cookStatus?: number
  /** What GET /api/household gives; it fails without. */
  household?: HouseholdState
  /** Whether the API gives the person's own plan when asked for the household's. */
  fallsBack?: boolean
  /** What was had lately, as picking goes by; it fails without. */
  had?: RecentMeal[]
}

function mockApi({
  recipes = RECIPES,
  recipesStatus = 200,
  planned = [],
  mine,
  past = [],
  pastMine,
  pastHeld = Promise.resolve(),
  planStatus = 200,
  removeStatus = 204,
  cookStatus = 204,
  household,
  fallsBack = false,
  had,
}: Api) {
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
    if (url === '/api/user') return reply({ recipes }, recipesStatus)
    if (url === '/api/household' && household) return reply(household)
    if (url.startsWith('/api/meal-plan/history?') && had) {
      return reply({ recipes: had })
    }
    if (url.startsWith('/api/meal-plan?')) {
      const params = new URL(url, 'http://test').searchParams
      const scope = fallsBack ? 'me' : params.get('scope')
      if (params.has('to')) {
        const meals = scope === 'me' && pastMine ? pastMine : past
        return pastHeld.then(() => reply({ meals, scope }))
      }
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

// The recipes had lately, which picking goes by
function HadLately() {
  const had = useMealHistory()
  return <output aria-label='Had lately'>{[...had.keys()].join(', ')}</output>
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

// What stays real, as only the clock is fake
const DO_NOT_FAKE: FakeableAPI[] = [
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
]

// Fakes timeouts too, for a message that clears after a while. It comes
// after any userEvent steps, as userEvent waits on real timeouts.
const fakeTimeouts = () =>
  jest.useFakeTimers({
    now: Date.now(),
    doNotFake: DO_NOT_FAKE.filter(
      name => name !== 'setTimeout' && name !== 'clearTimeout',
    ),
  })

beforeEach(() => {
  nextId = 1
  localStorage.clear()
  resetHouseholdState()
  forgetPlanScope()
  jest.useFakeTimers({ doNotFake: DO_NOT_FAKE })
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

// The card asking about the meals of the days just gone
const card = () => screen.queryByRole('region', { name: 'Did you cook these?' })
const button = (name: string) => screen.findByRole('button', { name })

// Each meal taken off the plan, with the plan it was on
const removeRequests = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method === 'DELETE')
    .map(([url, init]) => [url, JSON.parse(String(init?.body)).scope])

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

  describe('on phones', () => {
    // The card changes as the finger lifts, rather than once it's slid
    beforeEach(() => {
      screenIsWide(false, true)
      stubPointerEvents()
    })

    afterEach(() => screenIsWide(false))

    it('swipes the Up next card through the meals still to come', async () => {
      renderHome({
        planned: [
          meal(1, '2026-10-10', 'breakfast'),
          meal(2, '2026-10-10', 'dinner'),
          meal(4, '2026-10-11', 'lunch'),
        ],
      })
      await screen.findByRole('heading', { name: 'Meal plan' })
      const dish = (name: string) => screen.getByRole('heading', { name })

      // Breakfast is over by noon, so there's nothing before dinner
      swipe(dish('Chicken Tikka'), 100)
      expect(within(upNext()).getByText('Dinner tonight')).toBeInTheDocument()

      swipe(dish('Chicken Tikka'), -100)
      expect(
        within(screen.getByRole('region', { name: 'Later' })).getByText(
          'Lunch tomorrow',
        ),
      ).toBeInTheDocument()
    })
  })

  it('shows the other recipes planned for the next meal, each linked to the meal’s page on it', async () => {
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
    expect(next.getByRole('link', { name: 'Chicken Tikka' })).toHaveAttribute(
      'href',
      '/meals/2026-10-10/dinner?dish=1&from=plan',
    )
    expect(next.getByRole('link', { name: 'Rice' })).toHaveAttribute(
      'href',
      '/meals/2026-10-10/dinner?dish=2&from=plan',
    )
    // The meal, on its main dish
    expect(next.getByRole('link', { name: 'View meal' })).toHaveAttribute(
      'href',
      '/meals/2026-10-10/dinner?from=plan',
    )
    expect(next.queryByRole('link', { name: 'View recipe' })).toBeNull()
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

  describe('asking about the days just gone', () => {
    it('asks about the meals of the three days before today nobody marked cooked, the latest first', async () => {
      renderHome({
        // Breakfast is over by noon, and still on the plan below
        planned: [
          meal(1, '2026-10-10', 'breakfast'),
          meal(2, '2026-10-10', 'dinner'),
        ],
        past: [
          // Further back than it asks
          meal(3, '2026-10-06', 'dinner'),
          meal(4, '2026-10-07', 'dinner'),
          { ...meal(4, '2026-10-08', 'lunch'), cookedOn: '2026-10-08' },
          // Its recipe has since been deleted
          meal(99, '2026-10-08', 'dinner'),
          meal(1, '2026-10-09', 'breakfast'),
          meal(2, '2026-10-09', 'dinner'),
          meal(3, '2026-10-09', 'dinner'),
        ],
      })

      const asked = within(
        await screen.findByRole('region', { name: 'Did you cook these?' }),
      )
      expect(
        asked
          .getAllByRole('button', { name: /^Cooked: / })
          .map(cooked => cooked.getAttribute('aria-label')),
      ).toEqual([
        'Cooked: yesterday’s dinner',
        'Cooked: yesterday’s breakfast',
        'Cooked: Wednesday’s dinner',
      ])
      const [dinner, , wednesday] = asked.getAllByRole('listitem')
      expect(dinner).toHaveTextContent(
        /^YesterdayOct 9DinnerChicken Tikkawith RiceCookedDidn’t cook$/,
      )
      expect(
        within(dinner).getByRole('link', { name: 'Chicken Tikka' }),
      ).toHaveAttribute('href', '/meals/2026-10-09/dinner?dish=8&from=plan')
      expect(
        within(dinner).getByRole('button', {
          name: 'Didn’t cook yesterday’s dinner',
        }),
      ).toBeInTheDocument()
      expect(wednesday).toHaveTextContent(/^WednesdayOct 7DinnerChili/)
      // It sits above the next meal
      expect(
        screen
          .getByRole('region', { name: 'Did you cook these?' })
          .compareDocumentPosition(upNext()),
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
      expect(planRequests()).toContain(
        '/api/meal-plan?from=2026-10-07&to=2026-10-09&scope=household',
      )
    })

    it('marks every dish of a meal cooked, and can put it back', async () => {
      renderHome({
        past: [
          meal(2, '2026-10-09', 'dinner'),
          meal(3, '2026-10-09', 'dinner'),
          meal(4, '2026-10-08', 'dinner'),
        ],
      })

      await userEvent.click(await button('Cooked: yesterday’s dinner'))

      expect(
        await screen.findByText('Marked yesterday’s dinner cooked.'),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Cooked: yesterday’s dinner' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: 'Rice' }),
      ).not.toBeInTheDocument()
      // On to the next meal asked about
      const thursday = screen.getByRole('button', {
        name: 'Cooked: Thursday’s dinner',
      })
      await waitFor(() => expect(thursday).toHaveFocus())
      expect(cookRequests()).toEqual([
        { ids: [1, 2], cooked: true, today: '2026-10-10', scope: 'household' },
      ])

      await userEvent.click(screen.getByRole('button', { name: 'Undo' }))

      const back = await button('Cooked: yesterday’s dinner')
      await waitFor(() => expect(back).toHaveFocus())
      expect(screen.getByRole('link', { name: 'Rice' })).toBeInTheDocument()
      expect(screen.queryByText(/^Marked/)).not.toBeInTheDocument()
      expect(cookRequests().at(-1)).toEqual({
        ids: [1, 2],
        cooked: false,
        today: '2026-10-10',
        scope: 'household',
      })
    })

    it('takes every dish of a meal that wasn’t cooked off the plan', async () => {
      renderHome({
        past: [
          meal(2, '2026-10-09', 'dinner'),
          meal(3, '2026-10-09', 'dinner'),
          meal(4, '2026-10-08', 'dinner'),
        ],
      })

      await userEvent.click(await button('Didn’t cook yesterday’s dinner'))

      expect(
        await screen.findByText('Took yesterday’s dinner off the plan.'),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /yesterday’s dinner/ }),
      ).not.toBeInTheDocument()
      // There's nothing to undo
      expect(
        screen.queryByRole('button', { name: 'Undo' }),
      ).not.toBeInTheDocument()
      const thursday = screen.getByRole('button', {
        name: 'Cooked: Thursday’s dinner',
      })
      await waitFor(() => expect(thursday).toHaveFocus())
      expect(removeRequests()).toEqual([
        ['/api/meal-plan/1', 'household'],
        ['/api/meal-plan/2', 'household'],
      ])
      expect(cookRequests()).toEqual([])

      // The last one goes, and the card with it
      await userEvent.click(
        screen.getByRole('button', { name: 'Didn’t cook Thursday’s dinner' }),
      )

      await waitFor(() => expect(card()).not.toBeInTheDocument())
      expect(
        screen.getByText('Took Thursday’s dinner off the plan.'),
      ).toBeInTheDocument()
      await waitFor(() =>
        expect(
          screen.getByRole('heading', { name: 'Meal plan' }),
        ).toHaveFocus(),
      )
    })

    it('moves focus to the meal before once the last is marked, then to Undo', async () => {
      renderHome({
        past: [
          meal(2, '2026-10-09', 'dinner'),
          meal(4, '2026-10-08', 'dinner'),
        ],
      })

      await userEvent.click(await button('Cooked: Thursday’s dinner'))

      const yesterday = await button('Cooked: yesterday’s dinner')
      await waitFor(() => expect(yesterday).toHaveFocus())

      await userEvent.click(yesterday)

      await waitFor(() => expect(card()).not.toBeInTheDocument())
      expect(
        screen.getByText('Marked yesterday’s dinner cooked.'),
      ).toBeInTheDocument()
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus(),
      )
    })

    it('clears a meal marked cooked after 8 seconds, leaving focus where it is, but not one taken off', async () => {
      renderHome({
        past: [
          meal(2, '2026-10-09', 'dinner'),
          meal(4, '2026-10-08', 'dinner'),
        ],
      })
      const yesterday = await button('Cooked: yesterday’s dinner')
      fakeTimeouts()

      fireEvent.click(yesterday)

      expect(
        await screen.findByText('Marked yesterday’s dinner cooked.'),
      ).toBeInTheDocument()
      const thursday = screen.getByRole('button', {
        name: 'Cooked: Thursday’s dinner',
      })
      await waitFor(() => expect(thursday).toHaveFocus())

      act(() => jest.advanceTimersByTime(8000))

      expect(screen.queryByText(/^Marked/)).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Undo' }),
      ).not.toBeInTheDocument()
      expect(thursday).toHaveFocus()

      fireEvent.click(
        screen.getByRole('button', { name: 'Didn’t cook Thursday’s dinner' }),
      )

      expect(
        await screen.findByText('Took Thursday’s dinner off the plan.'),
      ).toBeInTheDocument()
      act(() => jest.advanceTimersByTime(8000))
      expect(screen.getByRole('status')).toHaveTextContent(
        'Took Thursday’s dinner off the plan.',
      )
    })

    it.each([
      ['Cooked: yesterday’s dinner', 'That meal couldn’t be marked cooked.'],
      ['Didn’t cook yesterday’s dinner', 'That meal couldn’t be removed.'],
    ])('keeps a meal it couldn’t change, with “%s”', async (name, message) => {
      renderHome({
        past: [meal(2, '2026-10-09', 'dinner')],
        cookStatus: 500,
        removeStatus: 500,
      })

      await userEvent.click(await button(name))

      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      const again = screen.getByRole('button', { name })
      expect(again).toBeEnabled()
      await waitFor(() => expect(again).toHaveFocus())
      expect(screen.queryByText(/^(Marked|Took)/)).not.toBeInTheDocument()
    })

    it('asks only once it knows what to ask about', async () => {
      let release: VoidFunction | undefined
      renderHome({
        planned: [meal(2, '2026-10-10', 'dinner')],
        past: [meal(4, '2026-10-09', 'dinner')],
        pastHeld: new Promise(resolve => {
          release = resolve
        }),
      })

      await screen.findByRole('region', { name: 'Up next' })
      expect(card()).not.toBeInTheDocument()

      await act(async () => release?.())

      expect(
        await screen.findByRole('region', { name: 'Did you cook these?' }),
      ).toBeInTheDocument()
    })

    it('asks about the plan chosen, and marks meals on it', async () => {
      renderHome({
        household: IN_A_HOUSEHOLD,
        past: [meal(2, '2026-10-09', 'dinner')],
        mine: [],
        pastMine: [meal(4, '2026-10-08', 'lunch')],
      })
      expect(await button('Cooked: yesterday’s dinner')).toBeInTheDocument()

      await userEvent.click(screen.getByRole('radio', { name: 'Just me' }))
      await userEvent.click(await button('Cooked: Thursday’s lunch'))

      expect(
        await screen.findByText('Marked Thursday’s lunch cooked.'),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Cooked: yesterday’s dinner' }),
      ).not.toBeInTheDocument()
      expect(planRequests().filter(url => url.includes('&to='))).toEqual([
        '/api/meal-plan?from=2026-10-07&to=2026-10-09&scope=household',
        '/api/meal-plan?from=2026-10-07&to=2026-10-09&scope=me',
      ])
      expect(cookRequests()).toEqual([
        { ids: [2], cooked: true, today: '2026-10-10', scope: 'me' },
      ])
    })

    it('keeps a meal marked while it was asking again', async () => {
      const dinner = meal(2, '2026-10-09', 'dinner')
      renderHome({ past: [dinner] })
      await button('Cooked: yesterday’s dinner')

      // The tab comes back into view, and the meal is marked cooked before
      // the meals asked about have loaded again
      let release: VoidFunction | undefined
      mockApi({
        past: [dinner],
        pastHeld: new Promise(resolve => {
          release = resolve
        }),
      })
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await userEvent.click(screen.getByRole('button', { name: /^Cooked/ }))
      await screen.findByText('Marked yesterday’s dinner cooked.')
      await act(async () => release?.())

      expect(card()).not.toBeInTheDocument()
    })

    it('asks again when the tab comes back into view', async () => {
      renderHome({ past: [meal(2, '2026-10-09', 'dinner')] })
      await button('Cooked: yesterday’s dinner')

      // Marked cooked on another device meanwhile
      mockApi({ past: [] })
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
      })

      await waitFor(() => expect(card()).not.toBeInTheDocument())
    })

    it('stops counting a meal that wasn’t cooked as had', async () => {
      const dinner = meal(2, '2026-10-09', 'dinner')
      // A meal of a day gone counts as had until it's taken off the plan
      const had = [{ recipeId: 2, lastHad: '2026-10-09', times: 1 }]
      mockApi({ past: [dinner], had })
      render(
        <RecipesProvider>
          <PlannedMealsProvider>
            <Home />
            <HadLately />
          </PlannedMealsProvider>
        </RecipesProvider>,
      )
      const hadLately = () => screen.getByRole('status', { name: 'Had lately' })
      await waitFor(() => expect(hadLately()).toHaveTextContent(/^2$/))

      mockApi({ past: [], had: [] })
      await userEvent.click(await button('Didn’t cook yesterday’s dinner'))

      await screen.findByText('Took yesterday’s dinner off the plan.')
      await waitFor(() => expect(hadLately()).toBeEmptyDOMElement())
    })

    it('puts back a meal marked cooked while it was asking about another plan', async () => {
      const dinner = meal(2, '2026-10-09', 'dinner')
      const plans = {
        household: IN_A_HOUSEHOLD,
        planned: [meal(4, '2026-10-10', 'dinner')],
        mine: [],
        pastMine: [],
      }
      renderHome({ ...plans, past: [dinner] })
      await userEvent.click(await button('Cooked: yesterday’s dinner'))
      await button('Undo')

      // The household's meals asked about load again on coming back to its
      // plan, which shows first, with Undo, before they have
      let release: VoidFunction | undefined
      mockApi({
        ...plans,
        past: [{ ...dinner, cookedOn: '2026-10-09' }],
        pastHeld: new Promise(resolve => {
          release = resolve
        }),
      })
      await userEvent.click(screen.getByRole('radio', { name: 'Just me' }))
      await screen.findByRole('heading', { name: 'Nothing planned yet' })
      await userEvent.click(screen.getByRole('radio', { name: 'Household' }))
      await userEvent.click(await button('Undo'))
      mockApi({ ...plans, past: [dinner] })
      await act(async () => release?.())

      expect(await button('Cooked: yesterday’s dinner')).toBeInTheDocument()
    })

    it('doesn’t bring back a meal marked cooked once its 8 seconds ran out on another plan', async () => {
      const dinner = meal(2, '2026-10-09', 'dinner')
      const plans = {
        household: IN_A_HOUSEHOLD,
        planned: [meal(4, '2026-10-10', 'dinner')],
        mine: [],
        pastMine: [],
      }
      renderHome({ ...plans, past: [dinner] })
      const yesterday = await button('Cooked: yesterday’s dinner')
      fakeTimeouts()
      fireEvent.click(yesterday)
      await screen.findByText('Marked yesterday’s dinner cooked.')

      mockApi({ ...plans, past: [{ ...dinner, cookedOn: '2026-10-09' }] })
      fireEvent.click(screen.getByRole('radio', { name: 'Just me' }))
      await screen.findByRole('heading', { name: 'Nothing planned yet' })
      act(() => jest.advanceTimersByTime(8000))
      fireEvent.click(screen.getByRole('radio', { name: 'Household' }))

      expect(
        await screen.findByRole('region', { name: 'Up next' }),
      ).toHaveTextContent('Chili')
      expect(screen.queryByText(/^Marked/)).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Undo' }),
      ).not.toBeInTheDocument()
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
        // The days just gone, to ask about, then from today on
        '/api/meal-plan?from=2026-10-07&to=2026-10-09&scope=household',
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

    it('links the dishes of a meal of more than one to its page on the plan shown', async () => {
      renderHome({
        household: IN_A_HOUSEHOLD,
        mine: [
          meal(4, '2026-10-10', 'dinner'),
          meal(3, '2026-10-10', 'dinner'),
          meal(2, '2026-10-11', 'dinner'),
          meal(1, '2026-10-11', 'dinner'),
        ],
        pastMine: [
          meal(2, '2026-10-09', 'dinner'),
          meal(3, '2026-10-09', 'dinner'),
        ],
      })
      await userEvent.click(
        await screen.findByRole('radio', { name: 'Just me' }),
      )
      await within(upNext()).findByRole('heading', { name: 'Chili' })

      const tomorrow = within(day(/^Tomorrow/))
      const asked = within(
        await screen.findByRole('region', { name: 'Did you cook these?' }),
      )
      expect(
        [
          within(upNext()).getByRole('link', { name: 'Rice' }),
          tomorrow.getByRole('link', { name: 'Chicken Tikka' }),
          tomorrow.getByRole('link', { name: 'Pancakes' }),
          asked.getByRole('link', { name: 'Rice' }),
        ].map(link => link.getAttribute('href')),
      ).toEqual([
        '/meals/2026-10-10/dinner?plan=me&dish=2&from=plan',
        '/meals/2026-10-11/dinner?plan=me&dish=3&from=plan',
        '/meals/2026-10-11/dinner?plan=me&dish=4&from=plan',
        '/meals/2026-10-09/dinner?plan=me&dish=6&from=plan',
      ])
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
