import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { WeekPage } from './week-page'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { resetHouseholdState } from '@/hooks/household-state'
import { choosePlanFor, forgetPlanScope } from '@/hooks/plan-scope'
import { useModals } from '@/hooks/use-modals'
import {
  useLoadPlannedMeals,
  useUpcomingMeals,
} from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import { householdState } from '@/utils/household-fixtures'
import type {
  HouseholdState,
  PlannedMeal,
  RecipeSummary,
} from '@/schemas/types'
import type { MealTime } from '@/utils/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
// The address has no plan in it unless a test says, as a notice's does
jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
  usePathname: () => '/week',
  useRouter: () => ({ replace }),
  useSearchParams: jest.fn(),
}))

const replace = jest.fn()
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
  plannedStatus?: number
  /** Meals of days before today. */
  past?: PlannedMeal[]
  pastStatus?: number
  /** The person's own meals, from today on and before, in a household. */
  mine?: { planned: PlannedMeal[]; past: PlannedMeal[] }
  /** What GET /api/household gives; it fails without. */
  household?: HouseholdState
  cookStatus?: number
  removeStatus?: number
  /** What putting a dish back gives, as Undo of a removal does. */
  restoreStatus?: number
}

// Requests held back, as on a slow network, until `letThrough`
let holding: ((url: string, init?: RequestInit) => boolean) | undefined
let held: VoidFunction[] = []
const holdBack = (matches: typeof holding) => {
  holding = matches
}
const letThrough = () =>
  act(async () => {
    for (const answer of held.splice(0)) answer()
  })

function mockApi({
  planned = [],
  past = [],
  pastStatus = 200,
  plannedStatus = 200,
  mine,
  household,
  cookStatus = 204,
  removeStatus = 204,
  restoreStatus = 201,
}: Api) {
  const answer = (url: string, init?: RequestInit) => {
    const moving = /^\/api\/meal-plan\/(\d+)$/.exec(url)
    if (init?.method === 'PATCH' && moving) {
      const { date, slot, main } = JSON.parse(String(init.body))
      const dish = [...planned, ...past].find(
        meal => meal.id === Number(moving[1]),
      )
      // Moved, it goes as a side unless asked to be the main dish
      return json({ meal: { ...dish, date, slot, main } })
    }
    if (init?.method === 'POST') {
      const { meals } = JSON.parse(String(init.body))
      const back = meals.map((meal: object) => ({ id: 100, ...meal }))
      return json({ meals: back }, restoreStatus)
    }
    if (init?.method === 'PATCH') return json({}, cookStatus)
    if (init?.method === 'DELETE') return json({}, removeStatus)
    if (url === '/api/user') return json({ recipes: RECIPES })
    if (url === '/api/household' && household) return json(household)
    if (url.startsWith('/api/meal-plan/history?')) return json({ recipes: [] })
    // Out of a household, the API gives the person's own plan
    const asked = new URL(url, 'http://test').searchParams.get('scope')
    const scope = household && !household.household ? 'me' : asked
    const plan = scope === 'me' && mine ? mine : { planned, past }
    if (/^\/api\/meal-plan\?from=[\d-]+&to=[\d-]+&scope=\w+$/.test(url)) {
      return json({ meals: plan.past, scope }, pastStatus)
    }
    if (url.startsWith('/api/meal-plan?')) {
      return json({ meals: plan.planned, scope }, plannedStatus)
    }
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) =>
    holding?.(url, init)
      ? new Promise(resolve => held.push(() => resolve(answer(url, init))))
      : answer(url, init),
  ) as never
}

// What the meal plan holds from today on, not cooked, as the home page
// shows it
function OnThePlan() {
  const meals = useUpcomingMeals()
  return (
    <output aria-label='On the plan'>
      {meals.map(meal => meal.recipe.title).join(', ')}
    </output>
  )
}

function Loaded({ start }: Readonly<{ start?: string }>) {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  return (
    <>
      <WeekPage start={start} />
      <OnThePlan />
    </>
  )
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
const pastRequests = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.map(([url]) => String(url))
    .filter(url => url.includes('&to='))

// The layout goes by the screen: the grid on laptops, a list of days on
// tablets, and a row of day buttons on phones
function screenIs(size: 'phone' | 'tablet' | 'laptop') {
  const width = { phone: 390, tablet: 800, laptop: 1280 }[size]
  jest.mocked(globalThis.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches: width >= Number(/(\d+)rem/.exec(query)?.[1]) * 16,
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }) as never,
  )
}

// A cell of the grid, by its meal and day of the week from Sunday
function cell(meal: string | RegExp, day: number) {
  const row = screen.getByRole('rowheader', { name: meal }).closest('tr')
  return within(within(row as HTMLElement).getAllByRole('cell')[day])
}

// A meal's dishes as it lists them, with the star on any
const dishesOf = (meal: ReturnType<typeof cell>) =>
  meal.getAllByRole('listitem').map(dish => {
    const star = dish.querySelector('svg.lucide-star') ? '★ ' : ''
    return `${star}${within(dish).getByRole('link').textContent}`
  })

const hrefOf = (meal: ReturnType<typeof cell>, name: RegExp) =>
  meal.getByRole('link', { name }).getAttribute('href')

const region = (name: string) => within(screen.getByRole('region', { name }))
const onThePlan = () => screen.getByRole('status', { name: 'On the plan' })

// What was sent each time meals were marked cooked or put back
const cookRequests = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method === 'PATCH')
    .map(([, init]) => JSON.parse(String(init?.body)))

// Each meal taken off the plan, with the plan it was on
const removeRequests = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method === 'DELETE')
    .map(([url, init]) => [url, JSON.parse(String(init?.body)).scope])

// Each dish moved, with where to and on which plan
const moveRequests = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([url]) => /\/api\/meal-plan\/\d+$/.test(String(url)))
    .filter(([, init]) => init?.method === 'PATCH')
    .map(([url, init]) => [url, JSON.parse(String(init?.body))])

// What a meal's More menu offers, once open
async function openMenu(button: HTMLElement) {
  await userEvent.click(button)
  return within(screen.getByRole('dialog'))
    .getAllByRole('button')
    .map(item => item.textContent)
}

const fromMenu = (item: string) =>
  userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: item }),
  )

// Opens a dish's own menu with a right-click, and chooses from it
async function fromDishMenu(dish: HTMLElement, item: string) {
  fireEvent.contextMenu(dish)
  await userEvent.click(screen.getByRole('menuitem', { name: item }))
}

// Moves a dish as its dialog does, once its menu has asked for the dialog
async function moveDish(dish: HTMLElement, to: MealTime) {
  await fromDishMenu(dish, 'Move…')
  await waitFor(() => expect(openModal).toHaveBeenCalled())
  const { onMove, onMoved } = openModal.mock.lastCall[1]
  await act(() => onMove(to))
  act(() => onMoved(to))
}

// The dishes shown with a menu, by name
const withMenus = () =>
  screen
    .getAllByRole('link')
    .filter(link => link.getAttribute('aria-haspopup') === 'menu')
    .map(link => link.textContent)

// What was sent each time a dish was put back
const restoreRequests = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method === 'POST')
    .map(([, init]) => JSON.parse(String(init?.body)))

// Meals over by noon on Wednesday that nobody marked cooked: Monday's
// dinner, with a side, and today's breakfast; and ones cooked or to come
const OVER = {
  past: [
    meal(1, '2026-10-11', 'dinner', '2026-10-11'),
    meal(3, '2026-10-12', 'lunch', '2026-10-12'),
    meal(4, '2026-10-12', 'dinner'),
    meal(2, '2026-10-12', 'dinner'),
  ],
  planned: [
    meal(3, '2026-10-14', 'breakfast'),
    meal(1, '2026-10-14', 'dinner'),
  ],
}
const dayButton = (name: RegExp) => screen.getByRole('button', { name })

const THIS_WEEK = {
  past: [meal(1, '2026-10-12', 'dinner', '2026-10-12')],
  planned: [
    meal(4, '2026-10-14', 'dinner'),
    meal(2, '2026-10-14', 'dinner'),
    meal(3, '2026-10-17', 'breakfast'),
  ],
}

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
  holding = undefined
  held = []
  localStorage.clear()
  resetHouseholdState()
  forgetPlanScope()
  openModal.mockReset()
  jest
    .mocked(useSearchParams)
    .mockReturnValue(
      new URLSearchParams() as ReturnType<typeof useSearchParams>,
    )
  screenIs('phone')
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  jest.mocked(useModals).mockReturnValue({ openModal, closeModal: jest.fn() })
  // Wednesday, October 14, 2026 at noon. Only the clock is fake.
  jest.useFakeTimers({
    now: new Date(2026, 9, 14, 12),
    doNotFake: DO_NOT_FAKE,
  })
})

afterEach(() => {
  jest.useRealTimers()
})

describe('components/meal-plan/week', () => {
  it('shows this week, Sunday to Saturday, with how many meals', async () => {
    renderWeek(THIS_WEEK)

    expect(
      await screen.findByRole('heading', { name: 'This week', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByText('Oct 11 to Oct 17')).toBeInTheDocument()
    expect(await screen.findByText('3 meals, 1 cooked')).toBeInTheDocument()
    expect(pastRequests()).toEqual([
      '/api/meal-plan?from=2026-10-11&to=2026-10-13&scope=household',
    ])
  })

  describe('on a laptop', () => {
    beforeEach(() => screenIs('laptop'))

    it('lines the meals up across the week, with today’s marked', async () => {
      renderWeek(THIS_WEEK)
      await screen.findByText('3 meals, 1 cooked')

      expect(
        screen.getAllByRole('columnheader').map(header => header.textContent),
      ).toEqual([
        'Sun, Oct 11Sun11',
        'Mon, Oct 12Mon12',
        'Tue, Oct 13Tue13',
        'Today, Oct 14Today14',
        'Tomorrow, Oct 15Thu15',
        'Fri, Oct 16Fri16',
        'Sat, Oct 17Sat17',
      ])
      expect(
        screen.getAllByRole('rowheader').map(header => header.textContent),
      ).toEqual(['Breakfast', 'Lunch', 'Dinner', 'Caloriesa serving each'])

      expect(cell('Dinner', 1).getByText('Cooked:')).toBeInTheDocument()
      expect(
        cell('Dinner', 1).getByRole('link', { name: /Chili/ }),
      ).toHaveAttribute('href', '/recipes/1')
      expect(
        cell('Dinner', 3).getByRole('link', { name: /^Tacos/ }),
      ).toBeVisible()
      expect(
        cell('Dinner', 3).getByRole('link', { name: 'Cornbread' }),
      ).toBeVisible()
      expect(cell('Dinner', 3).getByText('Up next')).toBeInTheDocument()
      expect(
        cell('Breakfast', 6).getByRole('link', { name: 'Pancakes' }),
      ).toBeVisible()
      // A serving of each dish, when the recipes say
      expect(cell(/^Calories/, 3).getByText('850 cal')).toBeInTheDocument()
      expect(cell(/^Calories/, 6).getByText('450 cal')).toBeInTheDocument()
      expect(cell(/^Calories/, 1).queryByText(/ cal$/)).toBeNull()
    })

    it('adds dishes only to meals still to come', async () => {
      renderWeek(THIS_WEEK)
      await screen.findByText('3 meals, 1 cooked')

      // Breakfast is over by noon, and the days before are past
      expect(cell('Breakfast', 3).queryByRole('button')).toBeNull()
      expect(
        cell('Lunch', 3).getByRole('button', {
          name: 'Add a dish to Lunch today',
        }),
      ).toBeInTheDocument()
      for (const meal of ['Breakfast', 'Lunch', 'Dinner']) {
        expect(cell(meal, 2).queryByRole('button')).toBeNull()
      }
      // A meal with dishes gets a small Add, an empty one a box to add one
      expect(
        cell('Dinner', 3).getByRole('button', {
          name: 'Add a dish to Dinner tonight',
        }),
      ).toHaveTextContent('Add')
      await userEvent.click(
        cell('Lunch', 5).getByRole('button', {
          name: 'Add a dish to Lunch on Friday',
        }),
      )

      expect(openModal).toHaveBeenCalledWith('AddDishModal', {
        date: '2026-10-16',
        slot: 'lunch',
      })
    })

    it('doesn’t add to a meal that’s been cooked', async () => {
      renderWeek({
        planned: [meal(4, '2026-10-14', 'dinner', '2026-10-14')],
      })
      await screen.findByText('1 meal, 1 cooked')

      expect(cell('Dinner', 3).getByText('Cooked:')).toBeInTheDocument()
      expect(cell('Dinner', 3).queryByRole('button')).toBeNull()
      expect(cell('Dinner', 3).queryByText('Up next')).toBeNull()
    })
  })

  describe('meals that are over', () => {
    const MONDAY = OVER.past.slice(2).map(dish => dish.id)
    const BREAKFAST = OVER.planned[0].id

    beforeEach(() => {
      screenIs('laptop')
    })

    it('get a More menu while a dish isn’t marked cooked', async () => {
      renderWeek(OVER)
      await screen.findByText('5 meals, 2 cooked')

      const monday = cell('Dinner', 1).getByRole('button', {
        name: 'More for Monday’s dinner',
      })
      expect(
        cell('Breakfast', 3).getByRole('button', {
          name: 'More for today’s breakfast',
        }),
      ).toBeInTheDocument()
      // Cooked, or still to come
      expect(cell('Dinner', 0).queryByRole('button')).toBeNull()
      expect(cell('Lunch', 1).queryByRole('button')).toBeNull()
      expect(
        cell('Dinner', 3)
          .getAllByRole('button')
          .map(button => button.getAttribute('aria-label')),
      ).toEqual(['Add a dish to Dinner tonight'])

      expect(await openMenu(monday)).toEqual([
        'Mark cooked',
        'Remove Tacos',
        'Remove Cornbread',
      ])
    })

    it('marks a meal of a day gone cooked, on its own day, and puts it back', async () => {
      renderWeek(OVER)
      await screen.findByText('5 meals, 2 cooked')

      await openMenu(
        cell('Dinner', 1).getByRole('button', {
          name: 'More for Monday’s dinner',
        }),
      )
      await fromMenu('Mark cooked')

      expect(
        await screen.findByText('Marked Monday’s dinner cooked.'),
      ).toBeInTheDocument()
      expect(cell('Dinner', 1).getAllByText('Cooked:')).toHaveLength(2)
      expect(cell('Dinner', 1).queryByRole('button')).toBeNull()
      expect(screen.getByText('5 meals, 3 cooked')).toBeInTheDocument()
      const undo = screen.getByRole('button', { name: 'Undo' })
      await waitFor(() => expect(undo).toHaveFocus())
      expect(cookRequests()).toEqual([
        {
          ids: MONDAY,
          cooked: true,
          today: '2026-10-14',
          scope: 'household',
        },
      ])

      await userEvent.click(undo)

      const back = await cell('Dinner', 1).findByRole('button', {
        name: 'More for Monday’s dinner',
      })
      await waitFor(() => expect(back).toHaveFocus())
      expect(cell('Dinner', 1).queryByText('Cooked:')).toBeNull()
      expect(screen.queryByText(/^Marked/)).toBeNull()
      expect(cookRequests().at(-1)).toEqual({
        ids: MONDAY,
        cooked: false,
        today: '2026-10-14',
        scope: 'household',
      })
    })

    it('clears a meal marked cooked after 8 seconds, moving focus from Undo to the heading', async () => {
      renderWeek(OVER)
      await screen.findByText('5 meals, 2 cooked')
      await openMenu(
        cell('Dinner', 1).getByRole('button', {
          name: 'More for Monday’s dinner',
        }),
      )
      fakeTimeouts()

      fireEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', {
          name: 'Mark cooked',
        }),
      )

      expect(
        await screen.findByText('Marked Monday’s dinner cooked.'),
      ).toBeInTheDocument()
      const undo = screen.getByRole('button', { name: 'Undo' })
      await waitFor(() => expect(undo).toHaveFocus())

      act(() => jest.advanceTimersByTime(8000))

      expect(screen.queryByText(/^Marked/)).toBeNull()
      expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
      expect(
        screen.getByRole('heading', { name: 'This week', level: 1 }),
      ).toHaveFocus()
      // Still cooked
      expect(cell('Dinner', 1).getAllByText('Cooked:')).toHaveLength(2)
      expect(cookRequests()).toHaveLength(1)
    })

    it('marks today’s meal cooked on the meal plan too', async () => {
      renderWeek(OVER)
      await screen.findByText('5 meals, 2 cooked')
      expect(onThePlan()).toHaveTextContent('Pancakes, Chili')

      await openMenu(
        cell('Breakfast', 3).getByRole('button', {
          name: 'More for today’s breakfast',
        }),
      )
      await fromMenu('Mark cooked')

      expect(
        await screen.findByText('Marked today’s breakfast cooked.'),
      ).toBeInTheDocument()
      expect(cell('Breakfast', 3).getByText('Cooked:')).toBeInTheDocument()
      expect(onThePlan()).toHaveTextContent(/^Chili$/)
      expect(cookRequests()).toEqual([
        {
          ids: [BREAKFAST],
          cooked: true,
          today: '2026-10-14',
          scope: 'household',
        },
      ])

      await userEvent.click(screen.getByRole('button', { name: 'Undo' }))

      await waitFor(() =>
        expect(onThePlan()).toHaveTextContent('Pancakes, Chili'),
      )
    })

    it('leaves a dish cooked already out of its menu', async () => {
      const side = meal(2, '2026-10-12', 'dinner')
      renderWeek({
        past: [meal(4, '2026-10-12', 'dinner', '2026-10-12'), side],
      })
      await screen.findByText('1 meal, 1 cooked')

      expect(
        await openMenu(
          cell('Dinner', 1).getByRole('button', {
            name: 'More for Monday’s dinner',
          }),
        ),
      ).toEqual(['Mark cooked', 'Remove from plan'])
      await fromMenu('Mark cooked')

      await screen.findByText('Marked Monday’s dinner cooked.')
      expect(cookRequests()).toEqual([
        {
          ids: [side.id],
          cooked: true,
          today: '2026-10-14',
          scope: 'household',
        },
      ])
    })

    it('says when a meal couldn’t be marked cooked', async () => {
      renderWeek({ ...OVER, cookStatus: 500 })
      await screen.findByText('5 meals, 2 cooked')

      await openMenu(
        cell('Dinner', 1).getByRole('button', {
          name: 'More for Monday’s dinner',
        }),
      )
      await fromMenu('Mark cooked')

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That meal couldn’t be marked cooked. Try again.',
      )
      expect(cell('Dinner', 1).queryByText('Cooked:')).toBeNull()
    })

    it('offers Undo only in the week of the meal', async () => {
      const { rerender } = renderWeek(OVER)
      await screen.findByText('5 meals, 2 cooked')
      await openMenu(
        cell('Dinner', 1).getByRole('button', {
          name: 'More for Monday’s dinner',
        }),
      )
      await fromMenu('Mark cooked')
      await screen.findByRole('button', { name: 'Undo' })

      // The week before, on the same plan, with days gone too
      mockApi({ ...OVER, past: [] })
      rerender(
        <RecipesProvider>
          <PlannedMealsProvider>
            <Loaded start='2026-10-07' />
          </PlannedMealsProvider>
        </RecipesProvider>,
      )

      await screen.findByRole('heading', { name: 'Week of Oct 4', level: 1 })
      await screen.findByText('Nothing planned')
      expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
    })

    describe('on a phone', () => {
      beforeEach(() => {
        screenIs('phone')
      })

      it('takes a dish of a meal of a day gone off the plan', async () => {
        renderWeek(OVER)
        await screen.findByText('5 meals, 2 cooked')
        await userEvent.click(dayButton(/^Monday/))

        const dinner = within(
          region('Monday, Oct 12').getByRole('region', { name: 'Dinner' }),
        )
        await openMenu(
          dinner.getByRole('button', { name: 'More for Monday’s dinner' }),
        )
        await fromMenu('Remove Cornbread')

        await waitFor(() =>
          expect(dinner.queryByRole('link', { name: 'Cornbread' })).toBeNull(),
        )
        expect(dinner.getByRole('link', { name: /^Tacos/ })).toBeInTheDocument()
        // Tacos is still to mark, so focus stays on the meal
        const more = dinner.getByRole('button', {
          name: 'More for Monday’s dinner',
        })
        await waitFor(() => expect(more).toHaveFocus())
        expect(removeRequests()).toEqual([
          [`/api/meal-plan/${MONDAY[1]}`, 'household'],
        ])
      })

      it('takes today’s meal off the meal plan too', async () => {
        renderWeek(OVER)
        await screen.findByText('5 meals, 2 cooked')

        const breakfast = within(
          region('Today, Oct 14').getByRole('region', { name: 'Breakfast' }),
        )
        await openMenu(
          breakfast.getByRole('button', {
            name: 'More for today’s breakfast',
          }),
        )
        await fromMenu('Remove from plan')

        await waitFor(() => expect(onThePlan()).toHaveTextContent(/^Chili$/))
        expect(
          region('Today, Oct 14').queryByRole('region', { name: 'Breakfast' }),
        ).toBeNull()
        // Nothing's left to mark, so focus goes to the page's heading
        await waitFor(() =>
          expect(
            screen.getByRole('heading', { name: 'This week', level: 1 }),
          ).toHaveFocus(),
        )
        expect(removeRequests()).toEqual([
          [`/api/meal-plan/${BREAKFAST}`, 'household'],
        ])
      })
    })
  })

  describe('each dish’s menu', () => {
    it.each([['laptop'], ['tablet']] as const)(
      'is on every dish not cooked, missed or to come, on a %s',
      async size => {
        screenIs(size)
        renderWeek(OVER)
        await screen.findByText('5 meals, 2 cooked')

        // Cooked on Sunday and Monday, so part of what was had
        expect(withMenus().toSorted()).toEqual([
          'Chili',
          'Cornbread',
          'Pancakes',
          'Tacos, main dish',
        ])
        expect(
          screen.getByRole('link', { name: 'Cooked: Chili' }),
        ).not.toHaveAttribute('aria-haspopup')
      },
    )

    it('is on the day’s dishes on a phone', async () => {
      renderWeek(OVER)
      await screen.findByText('5 meals, 2 cooked')

      expect(withMenus()).toEqual(['Pancakes', 'Chili'])
      await userEvent.click(dayButton(/^Monday/))
      expect(withMenus()).toEqual(['Tacos, main dish', 'Cornbread'])
    })

    it('names the dish and its meal, missed or to come', async () => {
      screenIs('laptop')
      renderWeek(OVER)
      await screen.findByText('5 meals, 2 cooked')

      fireEvent.contextMenu(
        cell('Dinner', 1).getByRole('link', { name: 'Cornbread' }),
      )
      expect(
        screen.getByRole('menu', {
          name: 'Cornbread · Monday’s dinner, missed',
        }),
      ).toBeInTheDocument()
      await userEvent.keyboard('{Escape}')

      fireEvent.contextMenu(
        cell('Dinner', 3).getByRole('link', { name: 'Chili' }),
      )
      expect(
        screen.getByRole('menu', { name: 'Chili · Dinner tonight' }),
      ).toBeInTheDocument()
    })

    it('opens the Move dialog for the dish', async () => {
      screenIs('laptop')
      renderWeek(OVER)
      await screen.findByText('5 meals, 2 cooked')
      const cornbread = OVER.past[3]

      await fromDishMenu(
        cell('Dinner', 1).getByRole('link', { name: 'Cornbread' }),
        'Move…',
      )

      await waitFor(() =>
        expect(openModal).toHaveBeenCalledWith('MoveDishModal', {
          dish: expect.objectContaining({
            id: cornbread.id,
            date: '2026-10-12',
          }),
          onMove: expect.any(Function),
          onMoved: expect.any(Function),
        }),
      )
    })

    it('takes a missed dish off, and Undo puts it back on its day without telling anyone', async () => {
      screenIs('laptop')
      renderWeek(OVER)
      await screen.findByText('5 meals, 2 cooked')
      const cornbread = OVER.past[3]

      await fromDishMenu(
        cell('Dinner', 1).getByRole('link', { name: 'Cornbread' }),
        'Remove from plan',
      )

      expect(
        await screen.findByText('Removed Cornbread from Monday’s dinner.'),
      ).toBeInTheDocument()
      // The meal keeps its other dish
      expect(
        cell('Dinner', 1).queryByRole('link', { name: 'Cornbread' }),
      ).toBeNull()
      expect(
        cell('Dinner', 1).getByRole('link', { name: /^Tacos/ }),
      ).toBeInTheDocument()
      const undo = screen.getByRole('button', { name: 'Undo' })
      await waitFor(() => expect(undo).toHaveFocus())
      expect(removeRequests()).toEqual([
        [`/api/meal-plan/${cornbread.id}`, 'household'],
      ])

      await userEvent.click(undo)

      const back = await cell('Dinner', 1).findByRole('link', {
        name: 'Cornbread',
      })
      await waitFor(() => expect(back).toHaveFocus())
      expect(restoreRequests()).toEqual([
        {
          meals: [{ recipeId: 2, date: '2026-10-12', slot: 'dinner' }],
          quiet: true,
          scope: 'household',
        },
      ])
      expect(screen.queryByText(/^Removed/)).toBeNull()
    })

    it('says when a dish couldn’t be put back, keeping Undo', async () => {
      screenIs('laptop')
      renderWeek({ ...OVER, restoreStatus: 500 })
      await screen.findByText('5 meals, 2 cooked')

      await fromDishMenu(
        cell('Dinner', 3).getByRole('link', { name: 'Chili' }),
        'Remove from plan',
      )
      await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That dish couldn’t be put back on the plan. Try again.',
      )
      expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
      expect(onThePlan()).toHaveTextContent(/^Pancakes$/)
    })

    it('waits while its dish comes off the plan', async () => {
      screenIs('laptop')
      renderWeek(OVER)
      await screen.findByText('5 meals, 2 cooked')
      const chili = cell('Dinner', 3).getByRole('link', { name: 'Chili' })
      holdBack((_, init) => init?.method === 'DELETE')

      await fromDishMenu(chili, 'Remove from plan')
      fireEvent.contextMenu(chili)

      expect(screen.queryByRole('menu')).toBeNull()
      await letThrough()
      expect(
        await screen.findByText('Removed Chili from dinner tonight.'),
      ).toBeInTheDocument()
    })

    it('leaves the Undo of what was done since be as an older Undo finishes', async () => {
      screenIs('laptop')
      renderWeek(OVER)
      await screen.findByText('5 meals, 2 cooked')
      await fromDishMenu(
        cell('Dinner', 1).getByRole('link', { name: /^Tacos/ }),
        'Remove from plan',
      )
      holdBack((_, init) => init?.method === 'POST')
      await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))

      // Tonight's chili comes off while the tacos go back
      await fromDishMenu(
        cell('Dinner', 3).getByRole('link', { name: 'Chili' }),
        'Remove from plan',
      )
      await screen.findByText('Removed Chili from dinner tonight.')
      await letThrough()

      expect(
        await cell('Dinner', 1).findByRole('link', { name: /^Tacos/ }),
      ).toBeInTheDocument()
      expect(
        screen.getByText('Removed Chili from dinner tonight.'),
      ).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled()
    })

    it('puts a missed dish moved back on its day though the plan from today on couldn’t be loaded', async () => {
      screenIs('laptop')
      renderWeek({ ...OVER, plannedStatus: 500 })
      await screen.findByText(/Your meal plan couldn’t be loaded/)
      const cornbread = await cell('Dinner', 1).findByRole('link', {
        name: 'Cornbread',
      })

      await moveDish(cornbread, { date: '2026-10-15', slot: 'lunch' })
      expect(
        cell('Dinner', 1).queryByRole('link', { name: 'Cornbread' }),
      ).toBeNull()
      await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))

      expect(
        await cell('Dinner', 1).findByRole('link', { name: 'Cornbread' }),
      ).toBeInTheDocument()
      expect(moveRequests()).toEqual([
        [
          `/api/meal-plan/${OVER.past[3].id}`,
          { date: '2026-10-15', slot: 'lunch', scope: 'household' },
        ],
        [
          `/api/meal-plan/${OVER.past[3].id}`,
          { date: '2026-10-12', slot: 'dinner', scope: 'household' },
        ],
      ])
    })

    it('says how to open it until it’s been opened on this device', async () => {
      screenIs('laptop')
      renderWeek(OVER)
      await screen.findByText('5 meals, 2 cooked')

      expect(
        screen.getByText(
          'Right-click a dish to move it, remove it or make it the main dish.',
        ),
      ).toBeInTheDocument()

      fireEvent.contextMenu(
        cell('Dinner', 3).getByRole('link', { name: 'Chili' }),
      )
      // Not while the menu's open, which would move the week under a finger
      expect(
        screen.getByText(
          'Right-click a dish to move it, remove it or make it the main dish.',
        ),
      ).toBeInTheDocument()
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })

      expect(screen.queryByText(/a dish to move it/)).toBeNull()
    })

    it('says to long-press by touch, and nothing in a week with no dish to move', async () => {
      // A phone, whose pointer is a finger
      jest.mocked(globalThis.matchMedia).mockImplementation(
        (query: string) =>
          ({
            matches: query === '(pointer: coarse)',
            media: query,
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
          }) as never,
      )
      const { unmount } = renderWeek(OVER)
      await screen.findByText('5 meals, 2 cooked')

      expect(
        screen.getByText(
          'Long-press a dish to move it, remove it or make it the main dish.',
        ),
      ).toBeInTheDocument()
      unmount()

      renderWeek({ past: [meal(1, '2026-10-12', 'dinner', '2026-10-12')] })
      await screen.findByText('1 meal, 1 cooked')
      expect(screen.queryByText(/a dish to move it/)).toBeNull()
    })
  })

  describe('the main dish', () => {
    beforeEach(() => screenIs('laptop'))

    it('leads its meal, starred where the meal has others, each of whose dishes links to its page', async () => {
      const tacos = meal(4, '2026-10-14', 'dinner')
      const cornbread = { ...meal(2, '2026-10-14', 'dinner'), main: true }
      const chili = meal(1, '2026-10-12', 'dinner', '2026-10-12')
      const bread = meal(2, '2026-10-12', 'dinner', '2026-10-12')
      renderWeek({
        past: [chili, bread],
        planned: [tacos, cornbread, meal(3, '2026-10-17', 'breakfast')],
      })
      await screen.findByText('3 meals, 1 cooked')

      expect(dishesOf(cell('Dinner', 3))).toEqual([
        '★ Cornbread, main dish',
        'Tacos',
      ])
      expect(dishesOf(cell('Dinner', 1))).toEqual([
        '★ Cooked: Chili, main dish',
        'Cooked: Cornbread',
      ])
      expect(dishesOf(cell('Breakfast', 6))).toEqual(['Pancakes'])
      expect([
        hrefOf(cell('Dinner', 3), /^Cornbread/),
        hrefOf(cell('Dinner', 3), /^Tacos/),
        hrefOf(cell('Dinner', 1), /^Cooked: Cornbread/),
        hrefOf(cell('Breakfast', 6), /^Pancakes/),
      ]).toEqual([
        `/meals/2026-10-14/dinner?dish=${cornbread.id}&from=week`,
        `/meals/2026-10-14/dinner?dish=${tacos.id}&from=week`,
        `/meals/2026-10-12/dinner?dish=${bread.id}&from=week`,
        '/recipes/3',
      ])
    })

    it('links to the meal’s page on the person’s own plan when that’s shown', async () => {
      const IN_A_HOUSEHOLD = householdState({
        household: {
          id: 7,
          name: '',
          displayName: 'Alex and Sam',
          members: [],
          invites: [],
          youOwn: false,
          full: false,
        },
      })
      const missed = meal(2, '2026-10-12', 'dinner')
      const tonight = meal(2, '2026-10-14', 'dinner')
      renderWeek({
        household: IN_A_HOUSEHOLD,
        mine: {
          past: [meal(4, '2026-10-12', 'dinner'), missed],
          planned: [meal(4, '2026-10-14', 'dinner'), tonight],
        },
      })
      await userEvent.click(
        await screen.findByRole('radio', { name: 'Just me' }),
      )
      await screen.findByText('2 meals')

      expect([
        hrefOf(cell('Dinner', 1), /^Cornbread/),
        hrefOf(cell('Dinner', 3), /^Cornbread/),
      ]).toEqual([
        `/meals/2026-10-12/dinner?plan=me&dish=${missed.id}&from=week`,
        `/meals/2026-10-14/dinner?plan=me&dish=${tonight.id}&from=week`,
      ])
    })

    it('can be another dish of a meal of more than one, from that dish’s menu', async () => {
      renderWeek({
        planned: [
          meal(4, '2026-10-14', 'dinner'),
          meal(2, '2026-10-14', 'dinner'),
          meal(3, '2026-10-17', 'breakfast'),
        ],
      })
      await screen.findByText('2 meals')
      const itemsOf = (dish: HTMLElement) => {
        fireEvent.contextMenu(dish)
        const items = screen
          .getAllByRole('menuitem')
          .map(item => item.textContent)
        fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
        return items
      }

      expect(
        itemsOf(cell('Dinner', 3).getByRole('link', { name: /^Cornbread/ })),
      ).toEqual(['Make main dish', 'Move…', 'Remove from plan'])
      expect(
        itemsOf(cell('Dinner', 3).getByRole('link', { name: /^Tacos/ })),
      ).toEqual(['Move…', 'Remove from plan'])
      expect(
        itemsOf(cell('Breakfast', 6).getByRole('link', { name: 'Pancakes' })),
      ).toEqual(['Move…', 'Remove from plan'])
    })

    it('can be a missed dish, which leads its meal at once', async () => {
      const tacos = meal(4, '2026-10-12', 'dinner')
      const cornbread = meal(2, '2026-10-12', 'dinner')
      renderWeek({ past: [tacos, cornbread] })
      await screen.findByText('1 meal')

      await fromDishMenu(
        cell('Dinner', 1).getByRole('link', { name: 'Cornbread' }),
        'Make main dish',
      )

      expect(dishesOf(cell('Dinner', 1))).toEqual([
        '★ Cornbread, main dish',
        'Tacos',
      ])
      await waitFor(() =>
        expect(
          cell('Dinner', 1).getByRole('link', { name: /^Cornbread/ }),
        ).toHaveFocus(),
      )
      expect(
        await screen.findByText('Cornbread is now the main dish.'),
      ).toHaveAttribute('role', 'status')
      expect(moveRequests()).toEqual([
        [`/api/meal-plan/${cornbread.id}`, { main: true, scope: 'household' }],
      ])
    })

    it('keeps its meal’s dish menus shut while it’s saved', async () => {
      renderWeek({
        planned: [
          meal(4, '2026-10-14', 'dinner'),
          meal(2, '2026-10-14', 'dinner'),
        ],
      })
      await screen.findByText('1 meal')
      holdBack((_, init) => init?.method === 'PATCH')
      const tacos = () =>
        cell('Dinner', 3).getByRole('link', { name: /^Tacos/ })

      await fromDishMenu(
        cell('Dinner', 3).getByRole('link', { name: /^Cornbread/ }),
        'Make main dish',
      )
      fireEvent.contextMenu(tacos())
      expect(screen.queryByRole('menu')).toBeNull()

      await letThrough()
      fireEvent.contextMenu(tacos())
      expect(screen.getByRole('menu')).toBeVisible()
    })

    it('goes back with the dish when it’s taken off, and Undo puts it back as the main dish', async () => {
      // Planned first, so the main dish though none is marked
      const tacos = meal(4, '2026-10-14', 'dinner')
      renderWeek({ planned: [tacos, meal(2, '2026-10-14', 'dinner')] })
      await screen.findByText('1 meal')

      await fromDishMenu(
        cell('Dinner', 3).getByRole('link', { name: /^Tacos/ }),
        'Remove from plan',
      )
      await waitFor(() =>
        expect(dishesOf(cell('Dinner', 3))).toEqual(['Cornbread']),
      )
      await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))

      // Back as a new dish, planned after the cornbread, yet the main one
      await waitFor(() =>
        expect(dishesOf(cell('Dinner', 3))).toEqual([
          '★ Tacos, main dish',
          'Cornbread',
        ]),
      )
      expect(restoreRequests()).toEqual([
        {
          meals: [
            { recipeId: 4, date: '2026-10-14', slot: 'dinner', main: true },
          ],
          quiet: true,
          scope: 'household',
        },
      ])
    })

    it('goes as a side with the dish moved, and Undo moves it back as the main dish', async () => {
      const pancakes = meal(3, '2026-10-15', 'lunch')
      const tacos = meal(4, '2026-10-14', 'dinner')
      const chili = meal(1, '2026-10-14', 'dinner')
      const cornbread = { ...meal(2, '2026-10-14', 'dinner'), main: true }
      renderWeek({ planned: [pancakes, tacos, chili, cornbread] })
      await screen.findByText('2 meals')

      await moveDish(
        cell('Dinner', 3).getByRole('link', { name: /^Cornbread/ }),
        { date: '2026-10-15', slot: 'lunch' },
      )
      expect(dishesOf(cell('Lunch', 4))).toEqual([
        '★ Pancakes, main dish',
        'Cornbread',
      ])
      expect(dishesOf(cell('Dinner', 3))).toEqual([
        '★ Tacos, main dish',
        'Chili',
      ])
      await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))

      await waitFor(() =>
        expect(dishesOf(cell('Dinner', 3))).toEqual([
          '★ Cornbread, main dish',
          'Tacos',
          'Chili',
        ]),
      )
      expect(moveRequests()).toEqual([
        [
          `/api/meal-plan/${cornbread.id}`,
          { date: '2026-10-15', slot: 'lunch', scope: 'household' },
        ],
        [
          `/api/meal-plan/${cornbread.id}`,
          {
            date: '2026-10-14',
            slot: 'dinner',
            main: true,
            scope: 'household',
          },
        ],
      ])
    })
  })

  describe('on a phone', () => {
    it('opens on today, with a dot for each meal planned', async () => {
      renderWeek(THIS_WEEK)
      await screen.findByText('3 meals, 1 cooked')

      expect(
        within(screen.getByRole('group', { name: 'Days' }))
          .getAllByRole('button')
          .map(button => button.getAttribute('aria-label')),
      ).toEqual([
        'Sunday, Oct 11',
        'Monday, Oct 12, 1 meal',
        'Tuesday, Oct 13',
        'Today, Oct 14, 1 meal',
        'Tomorrow, Oct 15',
        'Friday, Oct 16',
        'Saturday, Oct 17, 1 meal',
      ])
      expect(dayButton(/^Today/)).toHaveAttribute('aria-pressed', 'true')

      const today = region('Today, Oct 14')
      expect(today.getByText('850 cal')).toBeInTheDocument()
      // Breakfast is over with nothing planned; lunch is still to come
      expect(today.queryByText('Breakfast')).toBeNull()
      expect(
        today.getByRole('button', { name: 'Add a dish to Lunch today' }),
      ).toHaveTextContent('LunchAdd a dish')
      const dinner = within(today.getByRole('region', { name: 'Dinner' }))
      expect(dinner.getByText('Up next')).toBeInTheDocument()
      expect(dinner.getByRole('link', { name: /^Tacos/ })).toBeVisible()
      await userEvent.click(
        dinner.getByRole('button', { name: 'Add a dish to Dinner tonight' }),
      )
      expect(openModal).toHaveBeenCalledWith('AddDishModal', {
        date: '2026-10-14',
        slot: 'dinner',
      })
    })

    it('shows the day you choose', async () => {
      renderWeek(THIS_WEEK)
      await screen.findByText('3 meals, 1 cooked')

      await userEvent.click(dayButton(/^Monday/))
      expect(dayButton(/^Monday/)).toHaveAttribute('aria-pressed', 'true')
      expect(dayButton(/^Today/)).toHaveAttribute('aria-pressed', 'false')
      const monday = region('Monday, Oct 12')
      expect(monday.getByText('Cooked:')).toBeInTheDocument()
      expect(monday.queryByRole('button')).toBeNull()

      await userEvent.click(dayButton(/^Sunday/))
      expect(
        region('Sunday, Oct 11').getByText('Nothing was planned for this day.'),
      ).toBeInTheDocument()

      // Each meal of a day to come can take a dish
      await userEvent.click(dayButton(/^Tomorrow/))
      expect(
        region('Tomorrow, Oct 15')
          .getAllByRole('button')
          .map(button => button.getAttribute('aria-label')),
      ).toEqual([
        'Add a dish to Breakfast tomorrow',
        'Add a dish to Lunch tomorrow',
        'Add a dish to Dinner tomorrow',
      ])
    })

    it('opens another week on its first day', async () => {
      renderWeek(
        { planned: [meal(3, '2026-10-20', 'breakfast')] },
        '2026-10-21',
      )

      await screen.findByRole('heading', { name: 'Week of Oct 18', level: 1 })
      expect(dayButton(/^Sunday, Oct 18/)).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      expect(dayButton(/^Tuesday, Oct 20/)).toHaveAccessibleName(
        'Tuesday, Oct 20, 1 meal',
      )
    })
  })

  it('lists the days on a tablet', async () => {
    screenIs('tablet')
    renderWeek(THIS_WEEK)
    await screen.findByText('3 meals, 1 cooked')

    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.queryByRole('group', { name: 'Days' })).toBeNull()
    expect(
      screen.getAllByRole('heading', { level: 2 }).map(day => day.textContent),
    ).toEqual([
      'Sunday, Oct 11',
      'Monday, Oct 12',
      'Tuesday, Oct 13',
      'Today, Oct 14',
      'Tomorrow, Oct 15',
      'Friday, Oct 16',
      'Saturday, Oct 17',
    ])
    expect(region('Saturday, Oct 17').getByText('450 cal')).toBeInTheDocument()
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
    expect(screen.getByText('Oct 18 to Oct 24')).toBeInTheDocument()
    expect(screen.getByText('1 meal')).toBeInTheDocument()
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
    screenIs('laptop')
    renderWeek(
      { past: [meal(1, '2026-09-30', 'dinner', '2026-09-30')] },
      '2026-10-01',
    )

    expect(await screen.findByText('1 meal, 1 cooked')).toBeInTheDocument()
    expect(pastRequests()).toEqual([
      '/api/meal-plan?from=2026-09-27&to=2026-10-03&scope=household',
    ])
    expect(cell('Dinner', 3).getByText('Cooked:')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Plan meals' }),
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
    expect(screen.getByRole('link', { name: 'Plan meals' })).toHaveAttribute(
      'href',
      '/plan',
    )
  })

  describe('in a household', () => {
    const IN_A_HOUSEHOLD = householdState({
      household: {
        id: 7,
        name: '',
        displayName: 'Alex and Sam',
        members: [],
        invites: [],
        youOwn: false,
        full: false,
      },
    })

    it('shows the household’s week first, saying so under the heading', async () => {
      renderWeek({ ...THIS_WEEK, household: IN_A_HOUSEHOLD })

      // A long household name wraps, rather than widening the page
      const owner = await screen.findByText('For Alex and Sam')
      expect(owner).toHaveClass('wrap-anywhere')
      expect(owner.parentElement).toHaveClass('min-w-0')
      expect(
        within(screen.getByRole('group', { name: 'Plan for' })).getByRole(
          'radio',
          { name: 'Household' },
        ),
      ).toBeChecked()
      expect(await screen.findByText('3 meals, 1 cooked')).toBeInTheDocument()
    })

    it('shows the person’s own week, days before today too, once they choose it', async () => {
      renderWeek({
        ...THIS_WEEK,
        household: IN_A_HOUSEHOLD,
        mine: {
          planned: [],
          past: [meal(4, '2026-10-12', 'lunch', '2026-10-12')],
        },
      })
      await screen.findByText('3 meals, 1 cooked')

      await userEvent.click(screen.getByRole('radio', { name: 'Just me' }))

      expect(await screen.findByText('1 meal, 1 cooked')).toBeInTheDocument()
      expect(screen.getByText('Just for you')).toBeInTheDocument()
      expect(pastRequests()).toEqual([
        '/api/meal-plan?from=2026-10-11&to=2026-10-13&scope=household',
        '/api/meal-plan?from=2026-10-11&to=2026-10-13&scope=me',
      ])
    })

    it('offers to undo a meal of a day gone only while its plan shows', async () => {
      screenIs('laptop')
      renderWeek({
        ...OVER,
        household: IN_A_HOUSEHOLD,
        mine: { planned: [], past: [] },
      })
      await screen.findByText('5 meals, 2 cooked')
      await openMenu(
        cell('Dinner', 1).getByRole('button', {
          name: 'More for Monday’s dinner',
        }),
      )
      await fromMenu('Mark cooked')
      await screen.findByRole('button', { name: 'Undo' })

      await userEvent.click(screen.getByRole('radio', { name: 'Just me' }))

      await screen.findByText('Nothing planned')
      expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()

      await userEvent.click(screen.getByRole('radio', { name: 'Household' }))

      expect(
        await screen.findByRole('button', { name: 'Undo' }),
      ).toBeInTheDocument()
    })

    it('offers to undo a missed dish’s move only once both plans it crossed show again', async () => {
      screenIs('laptop')
      renderWeek({
        ...OVER,
        household: IN_A_HOUSEHOLD,
        mine: { planned: [], past: [] },
      })
      await screen.findByText('5 meals, 2 cooked')
      await moveDish(
        cell('Dinner', 1).getByRole('link', { name: 'Cornbread' }),
        { date: '2026-10-15', slot: 'lunch' },
      )
      await screen.findByRole('button', { name: 'Undo' })
      await userEvent.click(screen.getByRole('radio', { name: 'Just me' }))
      await screen.findByText('Nothing planned')

      // Back on the household's plan, the days before today come first
      holdBack(
        url => url.startsWith('/api/meal-plan?') && !url.includes('&to='),
      )
      await userEvent.click(screen.getByRole('radio', { name: 'Household' }))
      await waitFor(() => expect(pastRequests()).toHaveLength(3))
      await act(() => new Promise(resolve => setTimeout(resolve)))
      expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
      await letThrough()

      await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
      await waitFor(() => expect(moveRequests()).toHaveLength(2))
      expect(moveRequests()[1][1]).toEqual({
        date: '2026-10-12',
        slot: 'dinner',
        scope: 'household',
      })
    })

    it('shows the household’s week from a notice, on a device set to Just me', async () => {
      localStorage.setItem('feast-planner:plan-scope', 'me')
      jest
        .mocked(useSearchParams)
        .mockReturnValue(
          new URLSearchParams('start=2026-10-11&plan=household') as ReturnType<
            typeof useSearchParams
          >,
        )

      renderWeek(
        {
          ...THIS_WEEK,
          household: IN_A_HOUSEHOLD,
          mine: { planned: [], past: [] },
        },
        '2026-10-11',
      )

      expect(await screen.findByText('3 meals, 1 cooked')).toBeInTheDocument()
      expect(screen.getByText('For Alex and Sam')).toBeInTheDocument()
      expect(screen.getByRole('radio', { name: 'Household' })).toBeChecked()
      expect(replace).toHaveBeenCalledWith('/week?start=2026-10-11', {
        scroll: false,
      })
    })

    it('asks only for the household’s plan for a notice opened from the bell, on a device set to Just me', async () => {
      localStorage.setItem('feast-planner:plan-scope', 'me')
      const url = '/week?start=2026-10-11&plan=household'
      // As the bell does when the notice is tapped
      choosePlanFor(url)
      jest
        .mocked(useSearchParams)
        .mockReturnValue(
          new URL(url, 'http://test').searchParams as ReturnType<
            typeof useSearchParams
          >,
        )

      renderWeek(
        {
          ...THIS_WEEK,
          household: IN_A_HOUSEHOLD,
          mine: { planned: [], past: [] },
        },
        '2026-10-11',
      )

      expect(await screen.findByText('3 meals, 1 cooked')).toBeInTheDocument()
      const plansAsked = jest
        .mocked(globalThis.fetch)
        .mock.calls.map(([asked]) => String(asked))
        .filter(asked => asked.startsWith('/api/meal-plan'))
      expect(plansAsked.length).toBeGreaterThan(0)
      expect(
        plansAsked.filter(asked => !asked.endsWith('scope=household')),
      ).toEqual([])
    })

    it('has no switch out of a household', async () => {
      renderWeek({ ...THIS_WEEK, household: householdState() })

      await screen.findByText('3 meals, 1 cooked')
      expect(screen.queryByRole('group', { name: 'Plan for' })).toBeNull()
    })
  })
})
