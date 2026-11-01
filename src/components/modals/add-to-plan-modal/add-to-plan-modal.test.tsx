import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ModalProvider } from '@/components/modals/modal-provider'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { useModals } from '@/hooks/use-modals'
import { useLoadPlannedMeals } from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import { householdState } from '@/utils/household-fixtures'
import type {
  HouseholdState,
  PlannedMeal,
  RecentMeal,
  RecipeSummary,
} from '@/schemas/types'

// The address has no plan in it, which the plan switch would choose
jest.mock('next/navigation', () => ({
  usePathname: () => '/recipes/1',
  useRouter: () => ({ replace: jest.fn() }),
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

const PANCAKES = recipe(1, 'Pancakes', ['breakfast', 'sweet'])
const RICE = recipe(2, 'Rice', ['side'])
const TACOS = recipe(3, 'Tacos', ['dinner'])

// Saturday, October 10, 2026 at noon, after breakfast
const NOW = new Date(2026, 9, 10, 12)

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

type Api = {
  planned?: PlannedMeal[]
  history?: RecentMeal[]
  addStatus?: number
  /** What GET /api/household gives; it fails without. */
  household?: HouseholdState
}

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

function mockApi({
  planned = [],
  history = [],
  addStatus = 201,
  household,
}: Api) {
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
    if (url === '/api/user') return json({ recipes: [PANCAKES, RICE, TACOS] })
    if (url === '/api/household' && household) return json(household)
    if (url.startsWith('/api/meal-plan/history?')) {
      return json({ recipes: history })
    }
    if (url.startsWith('/api/meal-plan?')) return json({ meals: planned })
    if (url === '/api/meal-plan' && init?.method === 'POST') {
      if (addStatus >= 400) return json({ error: 'OOPS' }, addStatus)
      const { meals } = JSON.parse(String(init.body))
      return json(
        { meals: meals.map((meal: object) => ({ id: 100, ...meal })) },
        201,
      )
    }
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
}

const onAdded = jest.fn()

// Opened the way a recipe page opens it
function Page({ planning }: Readonly<{ planning: RecipeSummary }>) {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  const { openModal } = useModals()
  return (
    <button
      type='button'
      onClick={() =>
        openModal('AddToPlanModal', {
          recipe: {
            id: planning.id,
            title: planning.title,
            tags: planning.tags,
          },
          onAdded,
        })
      }
    >
      Open
    </button>
  )
}

async function openFor(planning: RecipeSummary, api: Api = {}) {
  mockApi(api)
  render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <ModalProvider>
          <Page planning={planning} />
        </ModalProvider>
      </PlannedMealsProvider>
    </RecipesProvider>,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Open' }))
  const dialog = await screen.findByRole('dialog', { name: 'Add to plan' })
  await within(dialog).findByRole('combobox', { name: 'Day' })
  return within(dialog)
}

const chosen = (dialog: ReturnType<typeof within>) => [
  (dialog.getByRole('combobox', { name: 'Day' }) as HTMLSelectElement).value,
  (dialog.getByRole('combobox', { name: 'Meal' }) as HTMLSelectElement).value,
]

beforeEach(() => {
  nextId = 1
  localStorage.clear()
  resetHouseholdState()
  forgetPlanScope()
  onAdded.mockReset()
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
})

const added = () => {
  const [, init] =
    jest
      .mocked(globalThis.fetch)
      .mock.calls.find(([, init]) => init?.method === 'POST') ?? []
  return JSON.parse(String(init?.body))
}

describe('components/modals/add-to-plan-modal', () => {
  it('starts on the next open meal of the kind it’s tagged for', async () => {
    // Breakfast is over today, and tomorrow's is planned
    const dialog = await openFor(PANCAKES, {
      planned: [meal(TACOS.id, '2026-10-11', 'breakfast')],
    })

    expect(chosen(dialog)).toEqual(['2026-10-12', 'breakfast'])
    expect(dialog.getByText('Pancakes')).toBeInTheDocument()
  })

  it('starts on dinner otherwise, past one cooked already', async () => {
    const dialog = await openFor(RICE, {
      planned: [meal(TACOS.id, '2026-10-10', 'dinner', '2026-10-10')],
    })

    expect(chosen(dialog)).toEqual(['2026-10-11', 'dinner'])
    expect(
      dialog.getByText('Nothing else is planned for this meal yet.'),
    ).toBeInTheDocument()
  })

  it('says what else is planned for the meal, which it joins', async () => {
    const dialog = await openFor(RICE, {
      planned: [meal(TACOS.id, '2026-10-10', 'dinner')],
    })

    await userEvent.selectOptions(
      dialog.getByRole('combobox', { name: 'Day' }),
      '2026-10-10',
    )

    expect(
      dialog.getByText('It joins Tacos for this meal.'),
    ).toBeInTheDocument()
  })

  it('won’t plan it twice for one meal', async () => {
    const dialog = await openFor(RICE, {
      planned: [meal(RICE.id, '2026-10-10', 'dinner')],
    })

    await userEvent.selectOptions(
      dialog.getByRole('combobox', { name: 'Day' }),
      '2026-10-10',
    )

    expect(
      dialog.getByText('It’s planned for this meal already.'),
    ).toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Add to plan' })).toBeDisabled()
  })

  it('says when it was had lately', async () => {
    const dialog = await openFor(RICE, {
      history: [{ recipeId: RICE.id, lastHad: '2026-10-07', times: 1 }],
    })

    expect(dialog.getByText('You had it 3 days ago')).toBeInTheDocument()
  })

  it('adds it to the meal chosen, and says which', async () => {
    const dialog = await openFor(RICE)

    await userEvent.selectOptions(
      dialog.getByRole('combobox', { name: 'Meal' }),
      'lunch',
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Add to plan' }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(onAdded).toHaveBeenCalledWith({ date: '2026-10-10', slot: 'lunch' })
    const [, init] =
      jest
        .mocked(globalThis.fetch)
        .mock.calls.find(([, init]) => init?.method === 'POST') ?? []
    expect(JSON.parse(String(init?.body))).toEqual({
      meals: [{ recipeId: RICE.id, date: '2026-10-10', slot: 'lunch' }],
      scope: 'household',
    })
  })

  it('says when it couldn’t be added', async () => {
    const dialog = await openFor(RICE, { addStatus: 500 })

    await userEvent.click(dialog.getByRole('button', { name: 'Add to plan' }))

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'It couldn’t be added to your plan. Try again.',
    )
    expect(onAdded).not.toHaveBeenCalled()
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
    it('says it’s adding to the household’s plan, and does', async () => {
      const dialog = await openFor(RICE, { household: IN_A_HOUSEHOLD })

      await dialog.findByText('Adding to the household’s plan')
      expect(
        screen.getByRole('dialog', { name: 'Add to plan' }),
      ).toHaveAccessibleDescription('Rice Adding to the household’s plan')
      await userEvent.click(dialog.getByRole('button', { name: 'Add to plan' }))

      await waitFor(() => expect(onAdded).toHaveBeenCalled())
      expect(added()).toMatchObject({ scope: 'household' })
    })

    it('says it’s adding to the person’s own plan when that’s chosen, and does', async () => {
      localStorage.setItem('feast-planner:plan-scope', 'me')
      const dialog = await openFor(RICE, { household: IN_A_HOUSEHOLD })

      expect(await dialog.findByText('Adding to your plan')).toBeInTheDocument()
      await userEvent.click(dialog.getByRole('button', { name: 'Add to plan' }))

      await waitFor(() => expect(onAdded).toHaveBeenCalled())
      expect(added()).toMatchObject({ scope: 'me' })
    })

    it('says nothing of plans out of a household', async () => {
      await openFor(RICE, { household: householdState() })
      await act(async () => {})

      expect(
        screen.getByRole('dialog', { name: 'Add to plan' }),
      ).toHaveAccessibleDescription('Rice')
    })
  })
})
