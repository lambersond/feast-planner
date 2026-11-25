import { useState } from 'react'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { choosePlanScope, forgetPlanScope } from './plan-scope'
import {
  useLoadPlannedMeals,
  useMealHistory,
  useMealPlanApis,
  useMealTimesTaken,
  usePlannedMealsScope,
  usePlannedMealsStatus,
  useUpcomingMeals,
} from './use-planned-meals'
import { useLoadRecipes } from './use-recipes'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { addDays, toDateKey } from '@/utils/meal-schedule'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { MealMove } from '@/schemas/meal-plan-schema'
import type { PlannedMeal } from '@/schemas/types'

const RECIPES = [
  { id: 1, title: 'Tomato Soup', tags: [] },
  { id: 2, title: 'Chili', tags: [] },
]

const dinner = (id: number, recipeId: number, date: string): PlannedMeal => ({
  id,
  recipeId,
  date,
  slot: 'dinner',
})

type Reply = { status?: number; body?: unknown }

const reply = ({ status = 200, body = {} }: Reply) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

let planned: PlannedMeal[] = []
// Where Move soup moves it to
let moveTo: MealMove = { date: '2026-10-12', slot: 'lunch' }
let history: Reply = {}
let mutation: Reply = {}
// The plan the API says the meals are from, when it says
let answeredFrom: PlanScopeName | undefined

beforeEach(() => {
  planned = []
  history = { body: { recipes: [] } }
  mutation = {}
  answeredFrom = undefined
  localStorage.clear()
  forgetPlanScope()
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
    if (url === '/api/user') return reply({ body: { recipes: RECIPES } })
    if (url.startsWith('/api/meal-plan/history?')) return reply(history)
    if (url.startsWith('/api/meal-plan?')) {
      return reply({ body: { meals: planned, scope: answeredFrom } })
    }
    if (init?.method) return reply(mutation)
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
})

function Plan() {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  const status = usePlannedMealsStatus()
  const meals = useUpcomingMeals()
  const taken = useMealTimesTaken()
  const { planMeals, moveMeal, removeMeal, setCooked, showMainDish } =
    useMealPlanApis()
  const scope = usePlannedMealsScope()
  const [error, setError] = useState('')

  return (
    <>
      <p>{`plan: ${scope ?? 'none'}`}</p>
      <p>
        {`${status}: ${meals
          .map(meal => `${meal.date} ${meal.recipe.title}`)
          .join(', ')}`}
      </p>
      <button
        type='button'
        onClick={() =>
          planMeals([
            { recipeId: 2, date: '2026-10-10', slot: 'dinner' },
          ]).catch((error_: Error) => setError(error_.message))
        }
      >
        Plan chili
      </button>
      <button
        type='button'
        onClick={() =>
          planMeals([{ recipeId: 1, date: '2026-10-11', slot: 'dinner' }], {
            quiet: true,
          }).catch((error_: Error) => setError(error_.message))
        }
      >
        Put soup back quietly
      </button>
      <button
        type='button'
        onClick={() =>
          moveMeal(5, moveTo).catch((error_: Error) => setError(error_.message))
        }
      >
        Move soup
      </button>
      <button
        type='button'
        onClick={() =>
          removeMeal(5).catch((error_: Error) => setError(error_.message))
        }
      >
        Remove soup
      </button>
      <button
        type='button'
        onClick={() =>
          setCooked([5], true).catch((error_: Error) =>
            setError(error_.message),
          )
        }
      >
        Cook soup
      </button>
      <button
        type='button'
        onClick={() =>
          setCooked([5], false).catch((error_: Error) =>
            setError(error_.message),
          )
        }
      >
        Put soup back
      </button>
      {(['household', 'me'] as const).map(on => (
        <button
          key={on}
          type='button'
          onClick={() =>
            showMainDish({ date: '2026-10-11', slot: 'dinner' }, 6, on)
          }
        >
          {`Show chili main on ${on}`}
        </button>
      ))}
      <p>{`taken: ${taken.map(time => time.date).join(', ')}`}</p>
      <output aria-label='Error'>{error}</output>
    </>
  )
}

const renderPlan = () =>
  render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <Plan />
      </PlannedMealsProvider>
    </RecipesProvider>,
  )

function History() {
  useLoadPlannedMeals(true)
  const status = usePlannedMealsStatus()
  const had = useMealHistory()
  return (
    <p>
      {`${status}: ${[...had.values()]
        .map(meal => `${meal.recipeId} on ${meal.lastHad}`)
        .join(', ')}`}
    </p>
  )
}

const renderHistory = () =>
  render(
    <PlannedMealsProvider>
      <History />
    </PlannedMealsProvider>,
  )

// Where each request went, and the plan its body named
const requests = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([url]) => url !== '/api/user')
    .map(([url, init]) =>
      init?.body
        ? `${init.method} ${url} ${JSON.parse(String(init.body)).scope}`
        : `GET ${url}`,
    )

describe('hooks/use-planned-meals', () => {
  it('loads the plan from today with its recipes', async () => {
    planned = [dinner(5, 1, '2026-10-11')]
    renderPlan()

    expect(
      await screen.findByText('ready: 2026-10-11 Tomato Soup'),
    ).toBeInTheDocument()
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringMatching(
        /^\/api\/meal-plan\?from=\d{4}-\d{2}-\d{2}&scope=household$/,
      ),
      expect.anything(),
    )
  })

  it('leaves out meals whose recipe was deleted', async () => {
    planned = [dinner(5, 1, '2026-10-11'), dinner(6, 99, '2026-10-12')]
    renderPlan()

    expect(
      await screen.findByText('ready: 2026-10-11 Tomato Soup'),
    ).toBeInTheDocument()
  })

  it('adds planned meals in the order they’re eaten', async () => {
    planned = [dinner(5, 1, '2026-10-11')]
    mutation = { status: 201, body: { meals: [dinner(7, 2, '2026-10-10')] } }
    renderPlan()
    await screen.findByText(/^ready/)

    await userEvent.click(screen.getByRole('button', { name: 'Plan chili' }))

    expect(
      await screen.findByText(
        'ready: 2026-10-10 Chili, 2026-10-11 Tomato Soup',
      ),
    ).toBeInTheDocument()
  })

  it('removes a meal, even one already gone', async () => {
    planned = [dinner(5, 1, '2026-10-11')]
    mutation = { status: 404 }
    renderPlan()
    await screen.findByText('ready: 2026-10-11 Tomato Soup')

    await userEvent.click(screen.getByRole('button', { name: 'Remove soup' }))

    expect(await screen.findByText('ready:')).toBeInTheDocument()
  })

  it.each([
    [500, 'That meal couldn’t be removed. Try again.'],
    [401, 'Sign in to continue.'],
  ])('keeps the meal when removing fails (%s)', async (status, message) => {
    planned = [dinner(5, 1, '2026-10-11')]
    mutation = { status, body: { error: 'X', message: 'Sign in to continue.' } }
    renderPlan()
    await screen.findByText('ready: 2026-10-11 Tomato Soup')

    await userEvent.click(screen.getByRole('button', { name: 'Remove soup' }))

    expect(
      await screen.findByRole('status', { name: 'Error' }),
    ).toHaveTextContent(message)
    expect(
      screen.getByText('ready: 2026-10-11 Tomato Soup'),
    ).toBeInTheDocument()
  })

  it('puts a meal back quietly, telling the household nothing', async () => {
    mutation = { status: 201, body: { meals: [dinner(8, 1, '2026-10-11')] } }
    renderPlan()
    await screen.findByText(/^ready/)

    await userEvent.click(
      screen.getByRole('button', { name: 'Put soup back quietly' }),
    )

    expect(
      await screen.findByText('ready: 2026-10-11 Tomato Soup'),
    ).toBeInTheDocument()
    const [, init] =
      jest
        .mocked(globalThis.fetch)
        .mock.calls.find(([, init]) => init?.method === 'POST') ?? []
    expect(JSON.parse(String(init?.body))).toEqual({
      meals: [{ recipeId: 1, date: '2026-10-11', slot: 'dinner' }],
      quiet: true,
      scope: 'household',
    })
  })

  describe('moving a meal', () => {
    const today = toDateKey(new Date())
    const inDays = (days: number) => addDays(today, days)

    it('moves it to another meal, in the order they’re eaten', async () => {
      planned = [dinner(5, 1, inDays(1)), dinner(6, 2, inDays(2))]
      moveTo = { date: inDays(3), slot: 'lunch' }
      mutation = {
        body: { meal: { id: 5, recipeId: 1, ...moveTo }, scope: 'household' },
      }
      renderPlan()
      await screen.findByText(/^ready: .+ Tomato Soup, /)

      await userEvent.click(screen.getByRole('button', { name: 'Move soup' }))

      expect(
        await screen.findByText(
          `ready: ${inDays(2)} Chili, ${inDays(3)} Tomato Soup`,
        ),
      ).toBeInTheDocument()
      const [url, init] =
        jest
          .mocked(globalThis.fetch)
          .mock.calls.find(([, init]) => init?.method === 'PATCH') ?? []
      expect(url).toBe('/api/meal-plan/5')
      expect(JSON.parse(String(init?.body))).toEqual({
        ...moveTo,
        scope: 'household',
      })
    })

    it('takes it off the plan from today on once it’s moved to a day gone', async () => {
      planned = [dinner(5, 1, inDays(1))]
      moveTo = { date: inDays(-1), slot: 'dinner' }
      mutation = { body: { meal: { id: 5, recipeId: 1, ...moveTo } } }
      renderPlan()
      await screen.findByText(/Tomato Soup/)

      await userEvent.click(screen.getByRole('button', { name: 'Move soup' }))

      expect(await screen.findByText('ready:')).toBeInTheDocument()
    })

    it.each([
      [409, 'It’s planned for that meal already.'],
      [500, 'That dish couldn’t be moved. Try again.'],
    ])(
      'keeps it where it was when it can’t be (%s)',
      async (status, message) => {
        planned = [dinner(5, 1, inDays(1))]
        mutation = {
          status,
          body: {
            error: 'ALREADY_PLANNED',
            message: 'It’s planned for that meal already.',
          },
        }
        renderPlan()
        await screen.findByText(/Tomato Soup/)

        await userEvent.click(screen.getByRole('button', { name: 'Move soup' }))

        expect(
          await screen.findByRole('status', { name: 'Error' }),
        ).toHaveTextContent(message)
        expect(
          screen.getByText(`ready: ${inDays(1)} Tomato Soup`),
        ).toBeInTheDocument()
      },
    )
  })

  it('says why meals couldn’t be added when it can', async () => {
    mutation = {
      status: 404,
      body: { error: 'NOT_FOUND', message: 'Some of those recipes are gone.' },
    }
    renderPlan()
    await screen.findByText(/^ready/)

    await userEvent.click(screen.getByRole('button', { name: 'Plan chili' }))

    expect(
      await screen.findByRole('status', { name: 'Error' }),
    ).toHaveTextContent('Some of those recipes are gone.')
  })

  it('leaves out meals cooked already, keeping their times taken', async () => {
    planned = [
      { ...dinner(5, 1, '2026-10-11'), cookedOn: '2026-10-11' },
      dinner(6, 2, '2026-10-12'),
    ]
    renderPlan()

    expect(
      await screen.findByText('ready: 2026-10-12 Chili'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('taken: 2026-10-11, 2026-10-12'),
    ).toBeInTheDocument()
  })

  it('marks a meal cooked, and puts it back', async () => {
    planned = [dinner(5, 1, '2026-10-11')]
    mutation = { status: 204 }
    renderPlan()
    await screen.findByText('ready: 2026-10-11 Tomato Soup')
    const historyLoads = () =>
      jest
        .mocked(globalThis.fetch)
        .mock.calls.filter(([url]) =>
          String(url).startsWith('/api/meal-plan/history?'),
        ).length
    const loadsBefore = historyLoads()

    await userEvent.click(screen.getByRole('button', { name: 'Cook soup' }))

    expect(await screen.findByText('ready:')).toBeInTheDocument()
    const [, init] = jest
      .mocked(globalThis.fetch)
      .mock.calls.find(([, init]) => init?.method === 'PATCH') ?? [undefined]
    expect(JSON.parse(String(init?.body))).toEqual({
      ids: [5],
      cooked: true,
      today: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      scope: 'household',
    })
    // What was had changed, so it loads again
    expect(historyLoads()).toBe(loadsBefore + 1)

    await userEvent.click(screen.getByRole('button', { name: 'Put soup back' }))

    expect(
      await screen.findByText('ready: 2026-10-11 Tomato Soup'),
    ).toBeInTheDocument()
  })

  it('keeps the meal on the plan when it can’t be marked cooked', async () => {
    planned = [dinner(5, 1, '2026-10-11')]
    mutation = { status: 500 }
    renderPlan()
    await screen.findByText('ready: 2026-10-11 Tomato Soup')

    await userEvent.click(screen.getByRole('button', { name: 'Cook soup' }))

    expect(
      await screen.findByRole('status', { name: 'Error' }),
    ).toHaveTextContent('That meal couldn’t be marked cooked. Try again.')
    expect(
      screen.getByText('ready: 2026-10-11 Tomato Soup'),
    ).toBeInTheDocument()
  })

  it('refreshes when the tab comes back into view', async () => {
    renderPlan()
    await screen.findByText('ready:')

    planned = [dinner(5, 2, '2026-10-12')]
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(
      await screen.findByText('ready: 2026-10-12 Chili'),
    ).toBeInTheDocument()
  })

  it('keeps a removal that lands while a refresh is loading', async () => {
    planned = [dinner(5, 1, '2026-10-11')]
    mutation = { status: 204 }
    renderPlan()
    await screen.findByText('ready: 2026-10-11 Tomato Soup')

    // A refresh starts, with the meal still on the server's list
    const answer = globalThis.fetch
    let finishLoad: VoidFunction | undefined
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) =>
      url.startsWith('/api/meal-plan?')
        ? new Promise(resolve => {
            finishLoad = () => resolve(answer(url, init))
          })
        : answer(url, init),
    ) as never
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    await userEvent.click(screen.getByRole('button', { name: 'Remove soup' }))
    await screen.findByText('ready:')
    await act(async () => {
      finishLoad?.()
    })

    expect(screen.getByText('ready:')).toBeInTheDocument()
  })

  it('reports a plan that fails to load', async () => {
    globalThis.fetch = jest.fn((url: string) =>
      url === '/api/user'
        ? reply({ body: { recipes: RECIPES } })
        : reply({ status: 500 }),
    ) as never
    renderPlan()

    expect(await screen.findByText('error:')).toBeInTheDocument()
  })

  it('loads what was had up to today along with the plan', async () => {
    history = {
      body: { recipes: [{ recipeId: 2, lastHad: '2026-10-07', times: 1 }] },
    }
    renderHistory()

    expect(
      await screen.findByText('ready: 2 on 2026-10-07'),
    ).toBeInTheDocument()
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringMatching(
        /^\/api\/meal-plan\/history\?today=\d{4}-\d{2}-\d{2}&scope=household$/,
      ),
      expect.anything(),
    )
  })

  it('still loads the plan when what was had doesn’t load', async () => {
    history = { status: 500 }
    renderHistory()

    expect(await screen.findByText('ready:')).toBeInTheDocument()
  })

  describe('which plan', () => {
    it('loads the household’s plan unless this device chose the person’s own', async () => {
      planned = [dinner(5, 1, '2026-10-11')]
      answeredFrom = 'household'
      renderPlan()

      expect(await screen.findByText('plan: household')).toBeInTheDocument()
      expect(requests()).toEqual([
        expect.stringMatching(
          /^GET \/api\/meal-plan\/history\?.*&scope=household$/,
        ),
        expect.stringMatching(/^GET \/api\/meal-plan\?.*&scope=household$/),
      ])
    })

    it('loads the person’s own plan when that’s what this device chose', async () => {
      localStorage.setItem('feast-planner:plan-scope', 'me')
      answeredFrom = 'me'
      renderPlan()

      expect(await screen.findByText('plan: me')).toBeInTheDocument()
      expect(requests()).toEqual([
        expect.stringMatching(/&scope=me$/),
        expect.stringMatching(/&scope=me$/),
      ])
    })

    it('loads the other plan when it’s chosen', async () => {
      planned = [dinner(5, 1, '2026-10-11')]
      answeredFrom = 'household'
      renderPlan()
      await screen.findByText('ready: 2026-10-11 Tomato Soup')

      planned = [dinner(6, 2, '2026-10-12')]
      answeredFrom = 'me'
      act(() => choosePlanScope('me'))

      expect(screen.getByText(/^loading/)).toBeInTheDocument()
      expect(
        await screen.findByText('ready: 2026-10-12 Chili'),
      ).toBeInTheDocument()
      expect(screen.getByText('plan: me')).toBeInTheDocument()
      expect(requests().slice(2)).toEqual([
        expect.stringMatching(/^GET \/api\/meal-plan\/history\?.*&scope=me$/),
        expect.stringMatching(/^GET \/api\/meal-plan\?.*&scope=me$/),
      ])
    })

    it('shows none of the last plan when the one chosen doesn’t load', async () => {
      planned = [dinner(5, 1, '2026-10-11')]
      answeredFrom = 'household'
      renderPlan()
      await screen.findByText('ready: 2026-10-11 Tomato Soup')

      const answer = globalThis.fetch
      globalThis.fetch = jest.fn((url: string, init?: RequestInit) =>
        url.startsWith('/api/meal-plan?')
          ? reply({ status: 500 })
          : answer(url, init),
      ) as never
      act(() => choosePlanScope('me'))

      expect(await screen.findByText('error:')).toBeInTheDocument()
      expect(screen.getByText('plan: none')).toBeInTheDocument()
      expect(screen.getByText(/^taken:/)).toHaveTextContent(/^taken:$/)
    })

    it('counts a plan that doesn’t say as the one asked for', async () => {
      renderPlan()

      expect(await screen.findByText('plan: household')).toBeInTheDocument()
    })

    it('changes the plan the meals shown are from, the person’s own when the household’s fell back', async () => {
      planned = [dinner(5, 1, '2026-10-11')]
      answeredFrom = 'me'
      renderPlan()
      await screen.findByText('plan: me')

      mutation = { status: 201, body: { meals: [dinner(7, 2, '2026-10-10')] } }
      await userEvent.click(screen.getByRole('button', { name: 'Plan chili' }))
      await screen.findByText(/Chili/)
      mutation = { status: 204 }
      await userEvent.click(screen.getByRole('button', { name: 'Cook soup' }))
      await userEvent.click(screen.getByRole('button', { name: 'Remove soup' }))

      expect(requests().filter(request => !request.startsWith('GET'))).toEqual([
        'POST /api/meal-plan me',
        'PATCH /api/meal-plan me',
        'DELETE /api/meal-plan/5 me',
      ])
      // What was had is loaded again from the same plan
      expect(requests().at(-2)).toMatch(
        /^GET \/api\/meal-plan\/history\?.*&scope=me$/,
      )
    })

    it('shows a dish made main only while the plan it’s on shows', async () => {
      answeredFrom = 'household'
      planned = [dinner(5, 1, '2026-10-11'), dinner(6, 2, '2026-10-11')]
      renderPlan()
      const before = 'ready: 2026-10-11 Tomato Soup, 2026-10-11 Chili'
      await screen.findByText(before)

      await userEvent.click(
        screen.getByRole('button', { name: 'Show chili main on me' }),
      )
      expect(screen.getByText(before)).toBeInTheDocument()

      await userEvent.click(
        screen.getByRole('button', { name: 'Show chili main on household' }),
      )
      expect(
        screen.getByText('ready: 2026-10-11 Chili, 2026-10-11 Tomato Soup'),
      ).toBeInTheDocument()
    })

    it('leaves meals added to a plan off another chosen meanwhile', async () => {
      answeredFrom = 'household'
      renderPlan()
      await screen.findByText('plan: household')
      let finishAdding: VoidFunction | undefined
      const answer = globalThis.fetch
      globalThis.fetch = jest.fn((url: string, init?: RequestInit) =>
        init?.method === 'POST'
          ? new Promise(resolve => {
              finishAdding = () =>
                resolve(
                  reply({
                    status: 201,
                    body: { meals: [dinner(7, 2, '2026-10-10')] },
                  }),
                )
            })
          : answer(url, init),
      ) as never

      await userEvent.click(screen.getByRole('button', { name: 'Plan chili' }))
      answeredFrom = 'me'
      act(() => choosePlanScope('me'))
      await screen.findByText('plan: me')
      await act(async () => {
        finishAdding?.()
      })

      expect(screen.getByText('ready:')).toBeInTheDocument()
    })
  })
})
