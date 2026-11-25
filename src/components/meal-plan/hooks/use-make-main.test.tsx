import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useMakeMain } from './use-make-main'
import { patchMainDish } from '@/utils/meal-plan-api'
import { withMainDish } from '@/utils/planned-meals'
import type { PlannedMeal } from '@/schemas/types'

// Tonight's dinner as the API lists it: chili, marked its main dish, then
// cornbread, planned first, and slaw
const DINNER: (PlannedMeal & { title: string })[] = [
  {
    id: 2,
    recipeId: 2,
    date: '2026-11-25',
    slot: 'dinner',
    main: true,
    title: 'Chili',
  },
  {
    id: 1,
    recipeId: 1,
    date: '2026-11-25',
    slot: 'dinner',
    title: 'Cornbread',
  },
  { id: 3, recipeId: 3, date: '2026-11-25', slot: 'dinner', title: 'Slaw' },
]

// A meal's dishes, each with a control that makes it main, as a meal's
// page has one beside its tabs, and a load of the plan, as when the tab
// comes back into view, that shows the meal as the server had it
function Meal() {
  const [dishes, setDishes] = useState(DINNER)
  const [error, setError] = useState<string>()
  const { status, makeMain } = useMakeMain({
    show: (time, id) => setDishes(current => withMainDish(current, time, id)),
    save: dish => patchMainDish('household', dish.id).then(() => {}),
    find: id =>
      screen
        .getAllByRole('link')
        .find(link => link.dataset.dish === String(id)),
    setError,
  })

  return (
    <>
      <ul>
        {dishes.map(dish => (
          <li key={dish.id}>
            <a href={`#${dish.id}`} data-dish={dish.id}>
              {dish.title}
            </a>
            <button type='button' onClick={() => makeMain(dish, dishes)}>
              {`Make ${dish.title} main`}
            </button>
          </li>
        ))}
      </ul>
      <button type='button' onClick={() => setDishes(DINNER)}>
        Load
      </button>
      <p role='status'>{status}</p>
      {error && <p role='alert'>{error}</p>}
    </>
  )
}

const reply = (status: number) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () =>
      Promise.resolve(
        status === 404
          ? { error: 'NOT_FOUND', message: 'That meal isn’t on your plan.' }
          : { meal: { id: 3, main: true } },
      ),
  })

// Answers the PATCH once `answer` settles, as `status`
let answer: Promise<number>
let settle: (status: number) => void

const order = () => screen.getAllByRole('link').map(link => link.textContent)

beforeEach(() => {
  answer = new Promise(resolve => (settle = resolve))
  globalThis.fetch = jest.fn(() => answer.then(reply)) as never
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('components/meal-plan/hooks/use-make-main', () => {
  it('shows the dish first at once, with focus, saves it, then says so', async () => {
    render(<Meal />)
    expect(order()).toEqual(['Chili', 'Cornbread', 'Slaw'])

    await userEvent.click(
      screen.getByRole('button', { name: 'Make Slaw main' }),
    )

    expect(order()).toEqual(['Slaw', 'Cornbread', 'Chili'])
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Slaw' })).toHaveFocus(),
    )
    expect(screen.getByRole('status')).toBeEmptyDOMElement()

    settle(200)

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Slaw is now the main dish.',
      ),
    )
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows it first again once it’s saved, as a load meanwhile showed the meal as it was', async () => {
    render(<Meal />)
    await userEvent.click(
      screen.getByRole('button', { name: 'Make Slaw main' }),
    )

    await userEvent.click(screen.getByRole('button', { name: 'Load' }))
    expect(order()).toEqual(['Chili', 'Cornbread', 'Slaw'])
    settle(200)

    await waitFor(() => expect(order()).toEqual(['Slaw', 'Cornbread', 'Chili']))
  })

  it('makes one dish of a meal main at a time, so one that fails puts back what the server has', async () => {
    render(<Meal />)
    await userEvent.click(
      screen.getByRole('button', { name: 'Make Slaw main' }),
    )

    await userEvent.click(
      screen.getByRole('button', { name: 'Make Cornbread main' }),
    )
    expect(globalThis.fetch).toHaveBeenCalledTimes(1)
    expect(order()).toEqual(['Slaw', 'Cornbread', 'Chili'])
    settle(500)

    await screen.findByRole('alert')
    expect(order()).toEqual(['Chili', 'Cornbread', 'Slaw'])
  })

  it('stops saying why it failed once it’s tried again', async () => {
    render(<Meal />)
    await userEvent.click(
      screen.getByRole('button', { name: 'Make Slaw main' }),
    )
    settle(500)
    await screen.findByRole('alert')

    answer = new Promise(resolve => (settle = resolve))
    await userEvent.click(
      screen.getByRole('button', { name: 'Make Slaw main' }),
    )

    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each([
    ['in the API’s words', () => settle(404), 'That meal isn’t on your plan.'],
    [
      'as it couldn’t be',
      () => settle(500),
      'That dish couldn’t be made the main dish. Try again.',
    ],
    [
      'as offline when it is',
      () => {
        jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
        settle(503)
      },
      'You’re offline. Try again once you’re connected.',
    ],
  ])(
    'puts the meal back as it was when it can’t be saved, saying why %s',
    async (_, fail, message) => {
      render(<Meal />)

      await userEvent.click(
        screen.getByRole('button', { name: 'Make Slaw main' }),
      )
      fail()

      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(order()).toEqual(['Chili', 'Cornbread', 'Slaw'])
      expect(screen.getByRole('status')).toBeEmptyDOMElement()
    },
  )
})
