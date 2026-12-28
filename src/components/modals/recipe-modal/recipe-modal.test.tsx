import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { RecipeModal } from './recipe-modal'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { useModals } from '@/hooks/use-modals'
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

const writeOne = () =>
  userEvent.click(screen.getByRole('button', { name: 'Write a recipe' }))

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
          imported={{
            recipe,
            warnings: [{ part: 'details', text: 'Read by AI.' }],
            found: true,
          }}
        />
      </RecipesProvider>,
    )

    expect(
      screen.getByRole('dialog', { name: 'Review recipe' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Title/)).toHaveValue('Chicken Parmesan')
    expect(screen.getByText('Read by AI.')).toBeInTheDocument()
    // From a site, so it keeps its link and can't be made public
    expect(screen.getByRole('link', { name: 'Allrecipes' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Imported: why it’s locked' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('switch', { name: 'Public' }),
    ).not.toBeInTheDocument()

    // There's no link to start over from, so cancelling closes it
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(closeModal).toHaveBeenCalledWith('RecipeModal')
  })

  // How each way it can stay private reads is for the form's own tests
  it('passes the form how the person can edit a saved recipe, and why it stays private', async () => {
    render(
      <RecipesProvider>
        <RecipeModal
          recipe={{
            ...recipe,
            sourceUrl: '',
            id: 5,
            authorId: 2,
            editAs: 'maker',
            imported: true,
          }}
        />
      </RecipesProvider>,
    )

    expect(
      await screen.findByRole('button', { name: 'Imported: why it’s locked' }),
    ).toBeInTheDocument()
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

  it('stays open on a stray click outside it, so nothing pasted is lost', async () => {
    renderModal()

    await userEvent.click(screen.getByTestId('modal__backdrop'))

    expect(closeModal).not.toHaveBeenCalled()
  })

  it('brings a field it focuses into view above the Save bar, not under it', () => {
    render(
      <RecipesProvider>
        <RecipeModal imported={{ recipe, warnings: [], found: true }} />
      </RecipesProvider>,
    )

    // What scrolls leaves room at its bottom for the bar that stays there
    expect(
      screen
        .getByRole('button', { name: 'Save recipe' })
        .closest('.overflow-y-auto'),
    ).toHaveClass('scroll-pb-24')
  })

  it('reviews a recipe from the person’s assistant as theirs, ready to be made public', () => {
    render(
      <RecipesProvider>
        <RecipeModal
          imported={{
            recipe: {
              ...recipe,
              sourceUrl: '',
              sourceName: '',
              tags: ['ai drafted'],
            },
            warnings: [],
            found: true,
            fromAssistant: true,
          }}
        />
      </RecipesProvider>,
    )

    expect(
      screen.getByRole('dialog', {
        name: 'Review recipe',
        description:
          'Check what your assistant wrote and fix anything that’s off.',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Remove ai drafted' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Public' })).not.toBeChecked()
  })

  describe('writing a recipe yourself', () => {
    it('opens a new recipe ready to type into', async () => {
      renderModal()

      await writeOne()

      expect(
        screen.getByRole('dialog', { name: 'New recipe' }),
      ).toBeInTheDocument()
      expect(screen.getByRole('textbox', { name: /Title/ })).toHaveFocus()
      expect(screen.getByLabelText('Amount 1')).toHaveValue('')
      expect(screen.getByLabelText('Ingredient 1')).toHaveValue('')
      expect(screen.getByLabelText('Step 1')).toHaveValue('')
      expect(screen.queryByLabelText('Ingredient 2')).not.toBeInTheDocument()
      expect(screen.queryByLabelText('Step 2')).not.toBeInTheDocument()
      expect(screen.queryByText('No ingredients yet.')).not.toBeInTheDocument()
      expect(screen.queryByText('No steps yet.')).not.toBeInTheDocument()
      // Nothing came from anywhere
      expect(screen.queryByText(/^From/)).not.toBeInTheDocument()
    })

    it('keeps the link typed as where it’s from', async () => {
      renderModal()

      await userEvent.type(
        screen.getByLabelText('Recipe link'),
        'grandma.example.com/pie',
      )
      await writeOne()

      expect(
        screen.getByRole('dialog', { name: 'New recipe' }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('link', { name: 'grandma.example.com' }),
      ).toHaveAttribute('href', 'https://grandma.example.com/pie')
    })

    it('saves without the rows left empty', async () => {
      renderModal()
      await writeOne()
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: () => Promise.resolve({ ...recipe, id: 3, authorId: 1 }),
      })
      globalThis.fetch = fetchMock

      await userEvent.type(screen.getByLabelText(/Title/), 'Toast')
      await userEvent.click(screen.getByRole('button', { name: 'Save recipe' }))

      await waitFor(() => expect(closeModal).toHaveBeenCalled())
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
        title: 'Toast',
        ingredients: [],
        steps: [],
      })
    })

    it('opens the same ready form once an import fails', async () => {
      renderModal()
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: () => Promise.resolve({ message: 'That site blocked it.' }),
      })

      await userEvent.type(
        screen.getByLabelText('Recipe link'),
        'https://blocked.example.com/x',
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Import recipe' }),
      )
      await userEvent.click(
        await screen.findByRole('button', { name: 'Fill it in manually' }),
      )

      expect(
        screen.getByRole('dialog', { name: 'New recipe' }),
      ).toBeInTheDocument()
      expect(screen.getByLabelText('Ingredient 1')).toHaveValue('')
      expect(screen.getByRole('textbox', { name: /Title/ })).toHaveFocus()
    })

    it('closes Add several on Escape, keeping the recipe open', async () => {
      renderModal()
      await writeOne()
      await userEvent.click(
        screen.getByRole('button', { name: 'Add several steps' }),
      )
      await userEvent.keyboard('{Escape}')

      expect(
        screen.queryByRole('textbox', { name: 'One step per line' }),
      ).not.toBeInTheDocument()
      expect(closeModal).not.toHaveBeenCalled()
      expect(
        screen.getByRole('dialog', { name: 'New recipe' }),
      ).toBeInTheDocument()
    })

    it('goes back to adding a recipe on starting over', async () => {
      renderModal()
      await writeOne()

      await userEvent.click(screen.getByRole('button', { name: 'Start over' }))

      expect(
        screen.getByRole('dialog', { name: 'Add a recipe' }),
      ).toBeInTheDocument()
    })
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
