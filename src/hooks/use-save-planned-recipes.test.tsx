import { act, renderHook } from '@testing-library/react'
import {
  PlannedMealsContext,
  PlannedMealsScopeContext,
  PlannedMealsStatusContext,
} from './planned-meals-context'
import { useSavePlannedRecipes } from './use-save-planned-recipes'
import { toDateKey } from '@/utils/meal-schedule'
import { canSaveInBackground, savePages } from '@/utils/save-planned-recipes'
import type { PlannedMealsStatus } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { PlannedMeal } from '@/schemas/types'
import type { ReactNode } from 'react'

jest.mock('@/utils/save-planned-recipes', () => ({
  ...jest.requireActual('@/utils/save-planned-recipes'),
  canSaveInBackground: jest.fn(),
  savePages: jest.fn(),
}))

const today = toDateKey(new Date())
const MEALS: PlannedMeal[] = [
  { id: 1, recipeId: 4, date: today, slot: 'dinner' },
  { id: 2, recipeId: 9, date: today, slot: 'lunch' },
]

// What the browser runs once it's idle
let idle: VoidFunction[]

function render(
  status: PlannedMealsStatus,
  meals = MEALS,
  scope: PlanScopeName = 'household',
) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <PlannedMealsContext value={meals}>
      <PlannedMealsStatusContext value={status}>
        <PlannedMealsScopeContext value={scope}>
          {children}
        </PlannedMealsScopeContext>
      </PlannedMealsStatusContext>
    </PlannedMealsContext>
  )
  return renderHook(() => useSavePlannedRecipes(), { wrapper })
}

const becomeIdle = () =>
  act(() => {
    for (const run of idle.splice(0)) run()
  })

beforeEach(() => {
  idle = []
  jest.mocked(canSaveInBackground).mockReturnValue(true)
  jest.mocked(savePages).mockResolvedValue()
  globalThis.requestIdleCallback = jest.fn((run: VoidFunction) => {
    idle.push(run)
    return idle.length
  }) as never
  globalThis.cancelIdleCallback = jest.fn((id: number) => {
    idle.splice(id - 1, 1)
  })
})

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'requestIdleCallback')
  Reflect.deleteProperty(globalThis, 'cancelIdleCallback')
})

describe('hooks/use-save-planned-recipes', () => {
  it('saves the plan’s recipes once it has loaded, when the browser’s idle', () => {
    render('ready')
    expect(savePages).not.toHaveBeenCalled()

    becomeIdle()

    expect(savePages).toHaveBeenCalledWith(
      ['/recipes/9', '/recipes/4'],
      expect.any(Function),
    )
  })

  it('saves the page of a meal of more than one dish, on the plan loaded', () => {
    render('ready', [...MEALS, { ...MEALS[0], id: 3, recipeId: 5 }], 'me')

    becomeIdle()

    expect(savePages).toHaveBeenCalledWith(
      ['/recipes/9', `/meals/${today}/dinner?plan=me`],
      expect.any(Function),
    )
  })

  it.each([
    ['before the plan has loaded', 'loading', MEALS, true],
    ['with nothing planned', 'ready', [], true],
    ['offline, or saving data', 'ready', MEALS, false],
  ] as const)('saves nothing %s', (_, status, meals, canSave) => {
    jest.mocked(canSaveInBackground).mockReturnValue(canSave)

    render(status, [...meals])
    becomeIdle()

    expect(savePages).not.toHaveBeenCalled()
  })

  it('stops saving when the app goes, and doesn’t start when it hadn’t yet', () => {
    const { unmount } = render('ready')
    becomeIdle()
    const [, cancelled] = jest.mocked(savePages).mock.calls[0]
    expect(cancelled()).toBe(false)

    unmount()

    expect(cancelled()).toBe(true)
    render('ready').unmount()
    becomeIdle()
    expect(savePages).toHaveBeenCalledTimes(1)
  })
})
