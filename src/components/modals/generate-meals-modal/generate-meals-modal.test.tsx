import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { GenerateMealsModal } from './generate-meals-modal'
import { ModalProvider } from '@/hooks/use-modals'
import { RecipesProvider, useLoadRecipes } from '@/hooks/use-recipes'
import type { RecipeSummary } from '@/schemas/recipe-schema'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))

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

const RECIPES = [
  recipe(1, 'Tomato Soup', ['soup', 'dinner']),
  recipe(2, 'Pancakes', ['breakfast']),
  recipe(3, 'Chili', ['dinner']),
  recipe(4, 'Gazpacho', ['soup', 'summer']),
]

function Loaded() {
  useLoadRecipes(true)
  return <GenerateMealsModal />
}

function renderModal(recipes = RECIPES) {
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ recipes }),
  })
  return render(
    <RecipesProvider>
      <ModalProvider>
        <Loaded />
      </ModalProvider>
    </RecipesProvider>,
  )
}

function plannedMeals() {
  const plan = screen.queryByRole('region', { name: 'Your meals' })
  if (!plan) return []
  return within(plan)
    .getAllByRole('link')
    .map(link => link.textContent)
    .toSorted()
}

async function setCount(count: number) {
  const input = screen.getByRole('spinbutton', { name: 'How many meals?' })
  await userEvent.clear(input)
  await userEvent.type(input, String(count))
}

beforeEach(() => {
  localStorage.clear()
  jest.mocked(useSession).mockReturnValue({
    data: { user: { id: 1 }, expires: '' },
    status: 'authenticated',
    update: jest.fn(),
  })
})

describe('components/modals/generate-meals-modal', () => {
  it('picks meals only from recipes with the chosen tags', async () => {
    renderModal()

    await userEvent.click(await screen.findByRole('button', { name: 'soup' }))
    expect(screen.getByText('2 recipes tagged soup')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

    expect(plannedMeals()).toEqual(['Gazpacho', 'Tomato Soup'])
    expect(screen.getByText(/That’s every matching recipe/)).toBeInTheDocument()
  })

  it('can require every chosen tag', async () => {
    renderModal()

    await userEvent.click(await screen.findByRole('button', { name: 'soup' }))
    await userEvent.click(screen.getByRole('button', { name: 'dinner' }))
    expect(
      screen.getByText('3 recipes with any of these tags'),
    ).toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('switch', {
        name: 'Only recipes with every chosen tag',
      }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

    expect(plannedMeals()).toEqual(['Tomato Soup'])
  })

  it('picks the number of meals asked for', async () => {
    renderModal()

    await screen.findByRole('button', { name: 'Pick meals' })
    await setCount(3)
    await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))

    expect(plannedMeals()).toHaveLength(3)
    expect(screen.getByRole('button', { name: 'Pick again' })).toBeEnabled()
  })

  it('swaps or removes a single meal', async () => {
    renderModal()

    await userEvent.click(await screen.findByRole('button', { name: 'dinner' }))
    await setCount(1)
    await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
    const [first] = plannedMeals()

    await userEvent.click(
      screen.getByRole('button', { name: `Swap ${first} for another recipe` }),
    )
    const [second] = plannedMeals()
    expect([first, second].toSorted()).toEqual(['Chili', 'Tomato Soup'])

    await userEvent.click(
      screen.getByRole('button', { name: `Remove ${second} from the plan` }),
    )
    expect(plannedMeals()).toEqual([])
  })

  it('remembers the plan the next time it opens', async () => {
    const { unmount } = renderModal()
    await screen.findByRole('button', { name: 'Pick meals' })
    await setCount(2)
    await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
    const picked = plannedMeals()
    unmount()

    renderModal()

    await screen.findByRole('button', { name: 'Pick again' })
    expect(plannedMeals()).toEqual(picked)
    expect(
      screen.getByRole('spinbutton', { name: 'How many meals?' }),
    ).toHaveValue(2)
  })

  it('shows the most used tags, and the rest on request', async () => {
    const many = Array.from({ length: 14 }, (_, index) =>
      recipe(10 + index, `Recipe ${index}`, [
        `tag ${String(index).padStart(2, '0')}`,
        ...(index < 3 ? ['dinner'] : []),
      ]),
    )
    renderModal(many)

    const more = await screen.findByRole('button', { name: 'All 15 tags' })
    expect(screen.getByRole('button', { name: 'dinner' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'tag 13' }),
    ).not.toBeInTheDocument()

    await userEvent.click(more)
    await userEvent.click(screen.getByRole('button', { name: 'tag 13' }))
    await userEvent.click(screen.getByRole('button', { name: 'Fewer tags' }))

    // A chosen tag stays in view
    expect(screen.getByRole('button', { name: 'tag 13' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('keeps the count within what it can plan', async () => {
    renderModal()

    await screen.findByRole('button', { name: 'Pick meals' })
    await setCount(30)

    expect(
      screen.getByRole('spinbutton', { name: 'How many meals?' }),
    ).toHaveValue(21)
  })

  it('only says it ran out when the plan holds every match', async () => {
    renderModal()

    await screen.findByRole('button', { name: 'Pick meals' })
    await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
    expect(plannedMeals()).toHaveLength(4)
    expect(screen.getByText(/That’s every matching recipe/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'soup' }))
    expect(
      screen.queryByText(/That’s every matching recipe/),
    ).not.toBeInTheDocument()
  })

  it('keeps a separate plan for each person', async () => {
    const { unmount } = renderModal()
    await screen.findByRole('button', { name: 'Pick meals' })
    await userEvent.click(screen.getByRole('button', { name: 'Pick meals' }))
    unmount()

    jest.mocked(useSession).mockReturnValue({
      data: { user: { id: 2 }, expires: '' },
      status: 'authenticated',
      update: jest.fn(),
    })
    renderModal()

    await screen.findByRole('button', { name: 'Pick meals' })
    expect(plannedMeals()).toEqual([])
    expect(
      JSON.parse(localStorage.getItem('feast-picker:meal-plan:1') ?? '{}')
        .mealIds,
    ).toHaveLength(4)
  })

  it('asks for recipes when there are none yet', async () => {
    renderModal([])

    expect(
      await screen.findByText(/Save a few recipes first/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Add a recipe' }),
    ).toBeInTheDocument()
  })
})
