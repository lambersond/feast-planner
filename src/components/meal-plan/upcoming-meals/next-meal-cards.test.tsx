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

const cards = (comingUp: MealGroup<UpcomingMeal>[]) => (
  <NextMealCards
    comingUp={comingUp}
    now={NOW}
    cooking={new Set()}
    onCook={jest.fn()}
    onAddDish={jest.fn()}
  />
)

const renderCards = () => render(cards(COMING_UP))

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

  it('does nothing on a swipe toward no meal, and swipes on straight after', () => {
    renderCards()

    fireEvent.pointerDown(title('Chicken Tikka'), touch(100))
    for (const x of [150, 200]) {
      fireEvent.pointerMove(title('Chicken Tikka'), touch(x))
      expect(screen.getAllByRole('region')).toHaveLength(1)
    }
    fireEvent.pointerUp(title('Chicken Tikka'), touch(200))
    expect(screen.getAllByRole('region')).toHaveLength(1)

    swipe(title('Chicken Tikka'), -100)
    settle()
    expect(
      within(card('Later')).getByRole('heading', { name: 'Chili' }),
    ).toBeInTheDocument()
  })

  it('puts the card back in place when the meal swiped to goes', () => {
    const { rerender } = renderCards()
    // What the cards slide in
    const track = card('Up next').parentElement?.parentElement

    swipe(title('Chicken Tikka'), -100)
    // Marked cooked from the list as the card slides to it
    rerender(cards([COMING_UP[0], COMING_UP[2]]))
    settle()

    expect(track?.style.transform).toBe('')
  })

  it('puts the card back in place at once when the meal shown changes as it slides', () => {
    const { rerender } = renderCards()
    const track = card('Up next').parentElement?.parentElement

    swipe(title('Chicken Tikka'), -100)
    // The next meal's marked cooked from the list as the card slides on
    rerender(cards(COMING_UP.slice(1)))

    expect(track?.style.transform).toBe('')
    expect(
      within(card('Up next')).getByRole('heading', { name: 'Chili' }),
    ).toBeInTheDocument()
  })

  it('moves focus in the card swiped from to the title of the one swiped to', () => {
    renderCards()
    screen.getByRole('button', { name: /add a dish/i }).focus()

    swipe(title('Chicken Tikka'), -100)
    settle()

    expect(screen.getByRole('link', { name: 'Chili' })).toHaveFocus()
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
