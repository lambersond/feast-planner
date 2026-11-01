import { render, screen } from '@testing-library/react'
import { useRecipeStatus } from './use-recipe-status'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { useLoadPlannedMeals } from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import type { PlannedMeal, RecipeSummary } from '@/schemas/types'

const recipe = (id: number): RecipeSummary => ({
  id,
  authorId: 1,
  title: `Recipe ${id}`,
  tags: [],
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  public: false,
  prepTime: 0,
  cookTime: 0,
  totalTime: 0,
})

let nextId = 1
const meal = (
  recipeId: number,
  date: string,
  slot: PlannedMeal['slot'],
  cookedOn?: string,
): PlannedMeal => ({ id: nextId++, recipeId, date, slot, cookedOn })

const json = (body: unknown) =>
  Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })

function Statuses() {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  const status = useRecipeStatus()
  return (
    <ul>
      {[...status].map(([id, line]) => (
        <li key={id}>{`${id}: ${line}`}</li>
      ))}
    </ul>
  )
}

async function statusesFor(meals: PlannedMeal[], recipes = 9) {
  globalThis.fetch = jest.fn((url: string) => {
    if (url === '/api/user') {
      return json({
        recipes: Array.from({ length: recipes }, (_, index) =>
          recipe(index + 1),
        ),
      })
    }
    if (url.startsWith('/api/meal-plan/history?')) return json({ recipes: [] })
    if (url.startsWith('/api/meal-plan?')) return json({ meals })
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
  render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <Statuses />
      </PlannedMealsProvider>
    </RecipesProvider>,
  )
  if (meals.length > 0) await screen.findAllByRole('listitem')
  return screen
    .queryAllByRole('listitem')
    .map(item => item.textContent)
    .toSorted()
}

beforeEach(() => {
  // Saturday, October 10, 2026 at noon, after breakfast is over
  jest.useFakeTimers({
    now: new Date(2026, 9, 10, 12),
    doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'setTimeout'],
  })
})

afterEach(() => {
  jest.useRealTimers()
})

describe('components/recipe/recipe-library/use-recipe-status', () => {
  it('says when each recipe is next on the plan', async () => {
    const lines = await statusesFor([
      meal(1, '2026-10-10', 'dinner'),
      meal(2, '2026-10-10', 'lunch'),
      meal(3, '2026-10-11', 'breakfast'),
      meal(4, '2026-10-14', 'dinner'),
      meal(5, '2026-10-16', 'lunch'),
      meal(6, '2026-10-20', 'dinner'),
    ])

    expect(lines).toEqual([
      '1: On your plan tonight',
      '2: On your plan today',
      '3: On your plan tomorrow',
      '4: On your plan Wednesday',
      '5: On your plan Friday',
      // A week or more away, where "Tuesday" alone would be unclear
      '6: On your plan Tue, Oct 20',
    ])
  })

  it('goes by the next meal a recipe is planned for', async () => {
    const lines = await statusesFor([
      meal(1, '2026-10-15', 'dinner'),
      meal(1, '2026-10-12', 'lunch'),
    ])

    expect(lines).toEqual(['1: On your plan Monday'])
  })

  it('leaves out meals that are over or cooked, and recipes not planned', async () => {
    const lines = await statusesFor([
      // Breakfast is over by noon
      meal(1, '2026-10-10', 'breakfast'),
      meal(2, '2026-10-10', 'dinner', '2026-10-10'),
      meal(3, '2026-10-11', 'dinner'),
    ])

    expect(lines).toEqual(['3: On your plan tomorrow'])
  })

  it('has nothing to say with nothing planned', async () => {
    expect(await statusesFor([])).toEqual([])
  })
})
