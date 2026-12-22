import { fireEvent, render, screen, within } from '@testing-library/react'
import { NextMealCards } from './next-meal-cards'
import {
  screenIsWide,
  settle,
  stubPointerEvents,
  swipe,
  touch,
} from '@/utils/swipe-test-utils'
import type { MealGroup, MealTime, UpcomingMeal } from '@/utils/types'

// Saturday, October 10, 2026 at noon
const NOW = new Date(2026, 9, 10, 12)

let nextId = 1
function planned(
  { date, slot }: MealTime,
  title: string,
): MealGroup<UpcomingMeal> {
  const id = nextId++
  const recipe = {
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
  return { date, slot, meals: [{ id, recipeId: id, date, slot, recipe }] }
}

const COMING_UP = [
  planned({ date: '2026-10-10', slot: 'dinner' }, 'Chicken Tikka'),
  planned({ date: '2026-10-11', slot: 'lunch' }, 'Chili'),
  planned({ date: '2026-10-12', slot: 'dinner' }, 'Pancakes'),
]

function renderCards() {
  render(
    <NextMealCards
      comingUp={COMING_UP}
      next={COMING_UP[0]}
      now={NOW}
      cooking={new Set()}
      onCook={jest.fn()}
      onAddDish={jest.fn()}
    />,
  )
}

const card = (name: string) => screen.getByRole('region', { name })
const title = (name: string) => screen.getByRole('heading', { name })

beforeEach(() => {
  jest.useFakeTimers()
  stubPointerEvents()
  screenIsWide(false)
})

afterEach(() => jest.useRealTimers())

describe('components/meal-plan/upcoming-meals/next-meal-cards', () => {
  it('swipes on to the meal after the next, left, and back, right', () => {
    renderCards()

    swipe(title('Chicken Tikka'), -100)
    settle()
    const later = within(card('Later'))
    expect(later.getByRole('heading', { name: 'Chili' })).toBeInTheDocument()
    expect(later.getByText('Lunch tomorrow')).toBeInTheDocument()

    swipe(title('Chili'), 100)
    settle()
    expect(
      within(card('Up next')).getByRole('heading', { name: 'Chicken Tikka' }),
    ).toBeInTheDocument()
  })

  it('stays still past the next meal', () => {
    renderCards()
    const track = card('Up next').parentElement?.parentElement

    fireEvent.pointerDown(title('Chicken Tikka'), touch(100))
    fireEvent.pointerMove(title('Chicken Tikka'), touch(200))
    expect(track).toHaveStyle({ transform: 'translateX(0px)' })
    fireEvent.pointerUp(title('Chicken Tikka'), touch(200))
    settle()

    expect(
      within(card('Up next')).getByRole('heading', { name: 'Chicken Tikka' }),
    ).toBeInTheDocument()
  })

  it('leaves the next meal in place on larger screens', () => {
    screenIsWide(true)
    renderCards()

    swipe(title('Chicken Tikka'), -100)
    settle()

    expect(
      within(card('Up next')).getByRole('heading', { name: 'Chicken Tikka' }),
    ).toBeInTheDocument()
  })
})
