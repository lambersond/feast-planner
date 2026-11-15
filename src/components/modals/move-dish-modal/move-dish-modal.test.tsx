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
import { MealPlanError } from '@/utils/meal-plan-api'
import type {
  HouseholdState,
  PlannedMeal,
  RecipeSummary,
} from '@/schemas/types'
import type { UpcomingMeal } from '@/utils/types'

// The address has no plan in it, which the plan switch would choose
jest.mock('next/navigation', () => ({
  usePathname: () => '/week',
  useRouter: () => ({ replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

function recipe(id: number, title: string): RecipeSummary {
  return {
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
  }
}

const CHILI = recipe(1, 'Chili')
const TACOS = recipe(2, 'Tacos')

// Wednesday, October 14, 2026 at noon, after breakfast
const NOW = new Date(2026, 9, 14, 12)

const dish = (date: string, slot: PlannedMeal['slot']): UpcomingMeal => ({
  id: 5,
  recipeId: CHILI.id,
  date,
  slot,
  recipe: CHILI,
})
// Yesterday's dinner, missed, and tomorrow's, still to come
const MISSED = dish('2026-10-13', 'dinner')
const TOMORROW = dish('2026-10-15', 'dinner')

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

type Api = { planned?: PlannedMeal[]; household?: HouseholdState }

function mockApi({ planned = [], household }: Api) {
  globalThis.fetch = jest.fn((url: string) => {
    if (url === '/api/user') return json({ recipes: [CHILI, TACOS] })
    if (url === '/api/household' && household) return json(household)
    if (url.startsWith('/api/meal-plan/history?')) return json({ recipes: [] })
    if (url.startsWith('/api/meal-plan?')) return json({ meals: planned })
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
}

const onMove = jest.fn()
const onMoved = jest.fn()

// Opened the way the week opens it
function Page({ moving }: Readonly<{ moving: UpcomingMeal }>) {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  const { openModal } = useModals()
  return (
    <button
      type='button'
      onClick={() =>
        openModal('MoveDishModal', { dish: moving, onMove, onMoved })
      }
    >
      Open
    </button>
  )
}

async function openFor(moving: UpcomingMeal, api: Api = {}) {
  mockApi(api)
  render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <ModalProvider>
          <Page moving={moving} />
        </ModalProvider>
      </PlannedMealsProvider>
    </RecipesProvider>,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Open' }))
  const dialog = await screen.findByRole('dialog', { name: 'Move dish' })
  return within(dialog)
}

const day = (dialog: ReturnType<typeof within>) =>
  dialog.getByRole('combobox', { name: 'Day' }) as HTMLSelectElement
const slot = (dialog: ReturnType<typeof within>) =>
  dialog.getByRole('combobox', { name: 'Meal' }) as HTMLSelectElement
const chosen = (dialog: ReturnType<typeof within>) => [
  day(dialog).value,
  slot(dialog).value,
]
const options = (select: HTMLSelectElement) =>
  [...select.options].map(option => option.textContent)

beforeEach(() => {
  localStorage.clear()
  resetHouseholdState()
  forgetPlanScope()
  onMove.mockReset()
  onMoved.mockReset()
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

describe('components/modals/move-dish-modal', () => {
  it('starts a missed dish on tonight’s dinner, offering only meals still to come', async () => {
    const dialog = await openFor(MISSED)

    expect(
      screen.getByRole('dialog', { name: 'Move dish' }),
    ).toHaveAccessibleDescription('Chili Missed: yesterday’s dinner')
    expect(chosen(dialog)).toEqual(['2026-10-14', 'dinner'])
    expect(options(day(dialog)).slice(0, 2)).toEqual([
      'Today, Oct 14',
      'Tomorrow, Oct 15',
    ])
    expect(options(day(dialog))).toHaveLength(28)
    // Breakfast is over
    expect(options(slot(dialog))).toEqual(['Lunch', 'Dinner'])

    await userEvent.selectOptions(day(dialog), '2026-10-16')
    expect(options(slot(dialog))).toEqual(['Breakfast', 'Lunch', 'Dinner'])
    expect(chosen(dialog)).toEqual(['2026-10-16', 'dinner'])
  })

  it('starts a dish still to come on the next day’s, never offering its own meal', async () => {
    const dialog = await openFor(TOMORROW)

    expect(dialog.getByText('Planned for dinner tomorrow')).toBeInTheDocument()
    expect(chosen(dialog)).toEqual(['2026-10-16', 'dinner'])

    await userEvent.selectOptions(day(dialog), '2026-10-15')

    expect(options(slot(dialog))).toEqual(['Breakfast', 'Lunch'])
    expect(chosen(dialog)).toEqual(['2026-10-15', 'breakfast'])
  })

  it('says what else the meal has, which it joins', async () => {
    const dialog = await openFor(MISSED, {
      planned: [
        { id: 9, recipeId: TACOS.id, date: '2026-10-14', slot: 'dinner' },
      ],
    })

    expect(
      await dialog.findByText('It joins Tacos for this meal.'),
    ).toBeInTheDocument()

    await userEvent.selectOptions(slot(dialog), 'lunch')
    expect(
      dialog.getByText('Nothing else is planned for this meal yet.'),
    ).toBeInTheDocument()
  })

  it.each([
    ['', undefined],
    // As tonight's, marked cooked early, which the plan still holds
    [', cooked', '2026-10-14'],
  ])('won’t move it to a meal that has it already%s', async (_, cookedOn) => {
    const dialog = await openFor(MISSED, {
      planned: [
        {
          id: 9,
          recipeId: CHILI.id,
          date: '2026-10-14',
          slot: 'dinner',
          ...(cookedOn && { cookedOn }),
        },
      ],
    })

    expect(
      await dialog.findByText('It’s planned for this meal already.'),
    ).toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Move' })).toBeDisabled()
  })

  it('moves it to the meal chosen, and closes', async () => {
    const dialog = await openFor(MISSED)

    await userEvent.selectOptions(day(dialog), '2026-10-15')
    await userEvent.selectOptions(slot(dialog), 'lunch')
    await userEvent.click(dialog.getByRole('button', { name: 'Move' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const to = { date: '2026-10-15', slot: 'lunch' }
    expect(onMove).toHaveBeenCalledWith(to)
    expect(onMoved).toHaveBeenCalledWith(to)
  })

  it.each([
    [
      'in the API’s words',
      new MealPlanError('It’s planned for that meal already.', 409),
      'It’s planned for that meal already.',
    ],
    [
      'otherwise',
      new Error('Failed to fetch'),
      'It couldn’t be moved. Try again.',
    ],
  ])(
    'says why it couldn’t be moved %s, staying open',
    async (_, error, message) => {
      onMove.mockRejectedValue(error)
      const dialog = await openFor(MISSED)

      await userEvent.click(dialog.getByRole('button', { name: 'Move' }))

      expect(await dialog.findByRole('alert')).toHaveTextContent(message)
      expect(dialog.getByRole('button', { name: 'Move' })).toBeEnabled()
      expect(onMoved).not.toHaveBeenCalled()
    },
  )

  it('stays open while it moves, to say if it couldn’t be', async () => {
    let fail: ((error: Error) => void) | undefined
    onMove.mockReturnValue(
      new Promise((_, reject) => {
        fail = reject
      }),
    )
    const dialog = await openFor(MISSED)

    await userEvent.click(dialog.getByRole('button', { name: 'Move' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Close' }))
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByTestId('modal__backdrop'))
    await act(async () => fail?.(new Error('Failed to fetch')))

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'It couldn’t be moved. Try again.',
    )
  })

  it('closes on Cancel, moving nothing', async () => {
    const dialog = await openFor(MISSED)

    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onMove).not.toHaveBeenCalled()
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

    it('says which plan the dish is on', async () => {
      const dialog = await openFor(MISSED, { household: IN_A_HOUSEHOLD })

      expect(
        await dialog.findByText('On the household’s plan'),
      ).toBeInTheDocument()
    })

    it('says nothing of plans out of a household', async () => {
      await openFor(MISSED, { household: householdState() })
      await act(async () => {})

      expect(
        screen.getByRole('dialog', { name: 'Move dish' }),
      ).toHaveAccessibleDescription('Chili Missed: yesterday’s dinner')
    })
  })
})
