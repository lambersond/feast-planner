import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { RecipeModal } from './recipe-modal'
import { useModals } from '@/hooks/use-modals'
import { RecipesProvider } from '@/hooks/use-recipes'
import type { RecipeInput } from '@/schemas/recipe-schema'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

const closeModal = jest.fn()

const recipe: RecipeInput = {
  title: 'Chicken Parmesan',
  description: '',
  sourceUrl: 'https://www.allrecipes.com/recipe/223042/chicken-parmesan/',
  sourceName: 'Allrecipes',
  imageUrl: '',
  prepTime: 0,
  cookTime: 0,
  totalTime: 0,
  servings: 4,
  tags: [],
  ingredients: [{ quantity: '2', name: 'chicken breasts' }],
  steps: [{ text: 'Bake until golden.' }],
  public: false,
}

beforeEach(() => {
  jest
    .mocked(useSession)
    .mockReturnValue({ data: { user: { id: 1 } } } as never)
  jest.mocked(useModals).mockReturnValue({ openModal: jest.fn(), closeModal })
})

describe('components/modals/recipe-modal', () => {
  it('opens a recipe imported elsewhere for review', async () => {
    render(
      <RecipesProvider>
        <RecipeModal
          imported={{ recipe, warnings: ['Read by AI.'], found: true }}
        />
      </RecipesProvider>,
    )

    expect(
      screen.getByRole('dialog', { name: 'Review recipe' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Title/)).toHaveValue('Chicken Parmesan')
    expect(screen.getByText('Read by AI.')).toBeInTheDocument()

    // There's no link to start over from, so cancelling closes it
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(closeModal).toHaveBeenCalledWith('RecipeModal')
  })

  it('starts from a link without one', () => {
    render(
      <RecipesProvider>
        <RecipeModal />
      </RecipesProvider>,
    )

    expect(
      screen.getByRole('dialog', { name: 'Add a recipe' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Recipe link')).toBeInTheDocument()
  })
})
