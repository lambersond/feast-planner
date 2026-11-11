import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecipeRow } from '../recipe-row'
import { RecipeCard } from './recipe-card'
import { useModals } from '@/hooks/use-modals'
import type { RecipeSummary } from '@/schemas/types'

jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

const RECIPE: RecipeSummary = {
  id: 7,
  authorId: 1,
  title: 'Cornbread',
  tags: ['side', 'baking', 'southern', 'quick'],
  sourceUrl: 'https://example.com/cornbread',
  sourceName: 'Example Kitchen',
  imageUrl: '',
  public: true,
  prepTime: 10,
  cookTime: 20,
  totalTime: 30,
  editAs: 'maker',
}

// Sam's, in the household, as the library has it
const SAMS: RecipeSummary = {
  ...RECIPE,
  authorId: 2,
  addedBy: 'Sam',
  editAs: 'member',
}

// One Sam saved, made by someone outside the household
const SAVED_BY_SAM: RecipeSummary = {
  ...SAMS,
  authorId: 3,
  editAs: undefined,
}

const openModal = jest.fn()

beforeEach(() => {
  openModal.mockReset()
  jest.mocked(useModals).mockReturnValue({ openModal, closeModal: jest.fn() })
})

const more = () => screen.getByRole('button', { name: 'More for Cornbread' })

async function choose(name: string) {
  await userEvent.click(more())
  await userEvent.click(screen.getByRole('button', { name }))
}

// What the More menu offers, left open
async function menuItems() {
  await userEvent.click(more())
  return within(screen.getByRole('dialog'))
    .getAllByRole('button')
    .map(item => item.textContent)
}

describe('components/recipe/recipe-card', () => {
  it('shows the recipe, linked to its page, with its status', () => {
    render(<RecipeCard recipe={RECIPE} status='On your plan tomorrow' />)

    expect(screen.getByRole('link', { name: 'Cornbread' })).toHaveAttribute(
      'href',
      '/recipes/7',
    )
    expect(screen.getByText('30 min')).toBeInTheDocument()
    expect(screen.getByText('Example Kitchen')).toBeInTheDocument()
    expect(screen.getByText('Public')).toBeInTheDocument()
    expect(screen.getByText('On your plan tomorrow')).toBeInTheDocument()
    const tags = within(screen.getByRole('list', { name: 'Tags' }))
    expect(tags.getAllByRole('listitem').map(tag => tag.textContent)).toEqual([
      'side',
      'baking',
      'southern',
      '+1 more',
    ])
  })

  it('has no status line for a recipe that isn’t coming up', () => {
    render(<RecipeCard recipe={RECIPE} />)

    expect(screen.queryByText(/On your plan/)).not.toBeInTheDocument()
  })

  it('adds it to the plan from the More menu', async () => {
    render(<RecipeCard recipe={RECIPE} />)

    await choose('Add to plan')

    expect(openModal).toHaveBeenCalledWith('AddToPlanModal', {
      recipe: { id: 7, title: 'Cornbread', tags: RECIPE.tags },
    })
    // The menu closes, leaving the modal
    expect(
      screen.queryByRole('button', { name: 'Add to plan' }),
    ).not.toBeInTheDocument()
  })

  it('edits it from the More menu', async () => {
    render(<RecipeCard recipe={RECIPE} />)

    await choose('Edit')

    expect(openModal).toHaveBeenCalledWith('RecipeModal', { recipe: RECIPE })
  })

  it('asks before deleting it, then deletes it', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve({ ok: true, status: 204 }),
    ) as never
    render(<RecipeCard recipe={RECIPE} />)

    await choose('Delete')

    expect(openModal).toHaveBeenCalledTimes(1)
    const [name, props] = openModal.mock.calls[0]
    expect(name).toBe('ConfirmationModal')
    expect(props).toMatchObject({
      title: 'Delete this recipe?',
      message: '“Cornbread” will be deleted for good.',
      confirmLabel: 'Delete recipe',
    })
    expect(globalThis.fetch).not.toHaveBeenCalled()

    await props.onConfirm()
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/recipe/7', {
      method: 'DELETE',
      credentials: 'include',
    })
  })

  it('says whose another member’s recipe is, under its title', () => {
    render(<RecipeCard recipe={SAMS} />)

    const title = screen.getByRole('heading', { name: 'Cornbread' })
    expect(title.nextElementSibling).toHaveTextContent(/^Sam’s$/)
    // The link to it is still named by its title alone
    expect(screen.getByRole('link', { name: 'Cornbread' })).toBeInTheDocument()
  })

  it('says nothing of whose the person’s own recipe is', () => {
    render(<RecipeCard recipe={{ ...RECIPE, addedBy: '' }} />)

    expect(screen.queryByText(/’s$/)).not.toBeInTheDocument()
  })

  it('offers Add to plan and Edit for another member’s recipe, as only they can delete it', async () => {
    render(<RecipeCard recipe={SAMS} />)

    const items = await menuItems()
    expect(items).toEqual(['Add to plan', 'Edit'])

    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(openModal).toHaveBeenCalledWith('RecipeModal', { recipe: SAMS })
  })

  it('offers only Add to plan for a recipe a member saved, which its maker outside the household changes', async () => {
    render(<RecipeCard recipe={SAVED_BY_SAM} />)

    const items = await menuItems()
    expect(items).toEqual(['Add to plan'])

    await userEvent.click(screen.getByRole('button', { name: 'Add to plan' }))
    expect(openModal).toHaveBeenCalledWith('AddToPlanModal', {
      recipe: { id: 7, title: 'Cornbread', tags: RECIPE.tags },
    })
  })

  it('offers Add to plan, Share, Edit and Delete for the person’s own recipe', async () => {
    render(<RecipeCard recipe={RECIPE} />)

    const items = await menuItems()
    expect(items).toEqual(['Add to plan', 'Share', 'Edit', 'Delete'])
  })

  it('has no menu or link to open it when read-only', () => {
    render(<RecipeCard recipe={RECIPE} readonly />)

    expect(
      screen.getByRole('heading', { name: 'Cornbread' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'More for Cornbread' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})

describe('components/recipe/recipe-row', () => {
  it('shows the recipe on one line, with the same menu', async () => {
    render(<RecipeRow recipe={RECIPE} status='On your plan tonight' />)

    expect(screen.getByRole('link', { name: 'Cornbread' })).toHaveAttribute(
      'href',
      '/recipes/7',
    )
    expect(screen.getByText('30 min')).toBeInTheDocument()
    expect(screen.getByText('On your plan tonight')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Tags' })).not.toBeInTheDocument()

    await choose('Add to plan')
    expect(openModal).toHaveBeenCalledWith(
      'AddToPlanModal',
      expect.objectContaining({ recipe: expect.objectContaining({ id: 7 }) }),
    )
  })

  it('says whose another member’s recipe is, with Delete left out of its menu', async () => {
    render(<RecipeRow recipe={SAMS} />)

    const title = screen.getByRole('heading', { name: 'Cornbread' })
    expect(title.nextElementSibling).toHaveTextContent(/^Sam’s$/)
    const items = await menuItems()
    expect(items).toEqual(['Add to plan', 'Edit'])
  })
})
