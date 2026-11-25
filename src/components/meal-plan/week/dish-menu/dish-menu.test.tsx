import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DishMenu } from './dish-menu'
import { useDishMenuOpened } from './use-dish-menu-opened'
import type { UpcomingMeal } from '@/utils/types'

const CHILI: UpcomingMeal = {
  id: 7,
  recipeId: 1,
  date: '2026-10-13',
  slot: 'dinner',
  recipe: {
    id: 1,
    authorId: 1,
    title: 'Chili',
    tags: [],
    sourceUrl: '',
    sourceName: '',
    imageUrl: '',
    public: false,
    prepTime: 0,
    cookTime: 0,
    totalTime: 30,
  },
}

const onMove = jest.fn()
const onRemove = jest.fn()
const onMakeMain = jest.fn()

// Whether the week would still say how to open the menu
function Hint() {
  return <p>{useDishMenuOpened() ? 'Hint gone' : 'Hint shown'}</p>
}

function renderMenu(busy = false, makeMain?: typeof onMakeMain) {
  return render(
    <>
      <DishMenu
        dish={CHILI}
        href='/recipes/1'
        main={false}
        heading='Chili · Tuesday’s dinner, missed'
        busy={busy}
        className='text-lg'
        onMove={onMove}
        onRemove={onRemove}
        onMakeMain={makeMain}
      />
      <Hint />
    </>,
  )
}

const dish = () => screen.getByRole('link', { name: 'Chili' })

// What storage does where the browser blocks it
const blocked = () => {
  throw new Error('Blocked')
}

beforeEach(() => {
  localStorage.clear()
})

describe('components/meal-plan/week/dish-menu', () => {
  it('links the dish to its recipe, saying how to open its menu', () => {
    renderMenu()

    expect(dish()).toHaveAttribute('href', '/recipes/1')
    expect(dish()).toHaveAttribute('aria-haspopup', 'menu')
    expect(dish()).toHaveAttribute('aria-expanded', 'false')
    expect(dish()).toHaveAccessibleDescription(
      'Long-press, right-click or press Shift+F10 for Move and Remove',
    )
    // Held, it neither selects nor shows the browser's link preview
    expect(dish()).toHaveClass(
      'text-lg',
      'select-none',
      '[-webkit-touch-callout:none]',
    )
  })

  it('opens on a right-click with the dish, its meal, Move and Remove', () => {
    renderMenu()

    expect(fireEvent.contextMenu(dish())).toBe(false)

    const menu = screen.getByRole('menu', {
      name: 'Chili · Tuesday’s dinner, missed',
    })
    expect(menu).toBeVisible()
    expect(dish()).toHaveAttribute('aria-expanded', 'true')
    // The popup the dish says it has is the menu itself
    expect(dish()).toHaveAttribute('aria-controls', menu.id)
    expect(screen.queryByRole('dialog')).toBeNull()
    const items = screen.getAllByRole('menuitem')
    expect(items.map(item => item.textContent)).toEqual([
      'Move…',
      'Remove from plan',
    ])
    // 44 px each, to tap
    for (const item of items) expect(item).toHaveClass('min-h-11')
  })

  it('opens from the keyboard, moves with the arrows, and Escape gives focus back', async () => {
    renderMenu()
    dish().focus()

    await userEvent.keyboard('{Shift>}{F10}{/Shift}')

    const [move, remove] = screen.getAllByRole('menuitem')
    await waitFor(() => expect(move).toHaveFocus())
    await userEvent.keyboard('{ArrowDown}')
    expect(remove).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(move).toHaveFocus()
    await userEvent.keyboard('{End}')
    expect(remove).toHaveFocus()

    await userEvent.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).toBeNull()
    await waitFor(() => expect(dish()).toHaveFocus())
  })

  it('keeps the browser’s own menu shut over it, as Windows opens that as the menu key comes up', async () => {
    renderMenu()
    dish().focus()

    fireEvent.keyDown(dish(), { key: 'ContextMenu' })

    const [move] = screen.getAllByRole('menuitem')
    await waitFor(() => expect(move).toHaveFocus())
    expect(fireEvent.contextMenu(move)).toBe(false)
  })

  it('closes and asks to move the dish once focus is back on it', async () => {
    renderMenu()
    fireEvent.contextMenu(dish())

    await userEvent.click(screen.getByRole('menuitem', { name: 'Move…' }))

    expect(screen.queryByRole('menu')).toBeNull()
    await waitFor(() => expect(onMove).toHaveBeenCalledWith(CHILI))
    expect(dish()).toHaveFocus()
    expect(onRemove).not.toHaveBeenCalled()
  })

  it('closes and takes the dish off', async () => {
    renderMenu()
    fireEvent.contextMenu(dish())

    await userEvent.click(
      screen.getByRole('menuitem', { name: 'Remove from plan' }),
    )

    expect(screen.queryByRole('menu')).toBeNull()
    expect(onRemove).toHaveBeenCalledWith(CHILI)
  })

  it('offers first to make the dish its meal’s main dish, where it can be', async () => {
    renderMenu(false, onMakeMain)
    expect(dish()).toHaveAccessibleDescription(
      'Long-press, right-click or press Shift+F10 for Make main dish, Move and Remove',
    )
    fireEvent.contextMenu(dish())

    expect(
      screen.getAllByRole('menuitem').map(item => item.textContent),
    ).toEqual(['Make main dish', 'Move…', 'Remove from plan'])
    await userEvent.click(
      screen.getByRole('menuitem', { name: 'Make main dish' }),
    )

    expect(screen.queryByRole('menu')).toBeNull()
    expect(onMakeMain).toHaveBeenCalledWith(CHILI)
  })

  it('waits while the dish is busy', () => {
    renderMenu(true)

    fireEvent.contextMenu(dish())
    fireEvent.keyDown(dish(), { key: 'ContextMenu' })

    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('remembers on this device that it’s been used, so the hint goes once it closes', () => {
    renderMenu()
    expect(screen.getByText('Hint shown')).toBeInTheDocument()

    fireEvent.contextMenu(dish())
    // Not while it's open, as the hint going would move the dishes under a
    // finger still held
    expect(screen.getByText('Hint shown')).toBeInTheDocument()
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })

    expect(screen.getByText('Hint gone')).toBeInTheDocument()
    expect(localStorage.getItem('feast-planner:dish-menu-opened')).toBe('true')
  })

  // Last, as what it remembers lasts the visit
  it('still remembers it for the visit where storage is blocked', () => {
    const getItem = jest
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(blocked)
    const setItem = jest
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(blocked)
    renderMenu()
    expect(screen.getByText('Hint shown')).toBeInTheDocument()

    fireEvent.contextMenu(dish())
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })

    expect(screen.getByText('Hint gone')).toBeInTheDocument()
    getItem.mockRestore()
    setItem.mockRestore()
  })
})
