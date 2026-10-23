import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { RecipeModal } from './recipe-modal'
import { useModals } from '@/hooks/use-modals'
import { RecipesProvider } from '@/hooks/use-recipes'
import { shrinkPhoto } from '@/utils/shrink-photo'
import type { RecipeInput } from '@/schemas/recipe-schema'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))
// Browsers shrink photos with a canvas, which jsdom doesn't have
jest.mock('@/utils/shrink-photo', () => ({
  ...jest.requireActual('@/utils/shrink-photo'),
  shrinkPhoto: jest.fn(),
}))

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

const PAGE = 'data:image/jpeg;base64,/9j/page'

// The recipe found, whatever was read
function mockImport() {
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: () => Promise.resolve({ recipe, warnings: [], found: true }),
  })
}

const renderModal = () =>
  render(
    <RecipesProvider>
      <RecipeModal />
    </RecipesProvider>,
  )

const offered = () =>
  screen.queryByRole('list', { name: 'Use one of the photos you read' })

beforeEach(() => {
  jest
    .mocked(useSession)
    .mockReturnValue({ data: { user: { id: 1 } } } as never)
  jest.mocked(useModals).mockReturnValue({ openModal: jest.fn(), closeModal })
  jest.mocked(shrinkPhoto).mockResolvedValue({
    type: 'image/jpeg',
    data: '/9j/page',
    preview: PAGE,
  })
  mockImport()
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

  it('offers the photos a recipe was read from as its photo', async () => {
    renderModal()

    await userEvent.upload(
      screen.getByLabelText('Choose photos of the recipe'),
      new File(['page'], 'page.jpg', { type: 'image/jpeg' }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Read recipe from photo' }),
    )

    expect(
      await screen.findByRole('dialog', { name: 'Review recipe' }),
    ).toBeInTheDocument()
    expect(offered()).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Use photo 1' })).toHaveAttribute(
      'src',
      PAGE,
    )
    // Only offered: the recipe has no photo until one's picked
    expect(
      screen.queryByRole('img', { name: 'Recipe photo' }),
    ).not.toBeInTheDocument()
  })

  it('offers no photos for a recipe read from a link', async () => {
    renderModal()

    await userEvent.type(
      screen.getByLabelText('Recipe link'),
      'https://www.allrecipes.com/recipe/223042/chicken-parmesan/',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    expect(
      await screen.findByRole('dialog', { name: 'Review recipe' }),
    ).toBeInTheDocument()
    expect(offered()).not.toBeInTheDocument()
  })

  it('forgets the photos read on starting over', async () => {
    renderModal()

    await userEvent.upload(
      screen.getByLabelText('Choose photos of the recipe'),
      new File(['page'], 'page.jpg', { type: 'image/jpeg' }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Read recipe from photo' }),
    )
    await userEvent.click(
      await screen.findByRole('button', { name: 'Start over' }),
    )
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    await userEvent.type(
      screen.getByLabelText('Recipe link'),
      'https://www.allrecipes.com/recipe/223042/chicken-parmesan/',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    expect(
      await screen.findByRole('dialog', { name: 'Review recipe' }),
    ).toBeInTheDocument()
    expect(offered()).not.toBeInTheDocument()
  })
})
