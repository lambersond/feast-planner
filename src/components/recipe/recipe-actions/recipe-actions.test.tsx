import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRouter } from 'next/navigation'
import { PrintRecipeContext } from '../hooks/use-print-recipe'
import { RecipeActions } from './recipe-actions'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { useModals } from '@/hooks/use-modals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import type { RecipeDetail } from '@/schemas/types'

jest.mock('next/navigation', () => ({ useRouter: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

const RECIPE: RecipeDetail = {
  id: 7,
  authorId: 1,
  title: 'Cornbread',
  description: '',
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  prepTime: 10,
  cookTime: 20,
  totalTime: 30,
  servings: 8,
  tags: ['side'],
  ingredients: [],
  steps: [],
  public: true,
  editAs: 'maker',
}

// Someone else's public recipe, outside the household, as they see it
const SOMEONE_ELSES: RecipeDetail = {
  ...RECIPE,
  authorId: 3,
  editAs: undefined,
}

const openModal = jest.fn()
// What the page does for Print, which can ask which method first
const print = jest.fn()

// The lock on a recipe that stays private, which says why when pressed
const LOCK = 'Imported: why it’s locked'

function Page({
  isAuthor = true,
  recipe = RECIPE,
}: Readonly<{ isAuthor?: boolean; recipe?: RecipeDetail }>) {
  useLoadRecipes(true)
  return <RecipeActions recipe={recipe} isAuthor={isAuthor} />
}

function renderPage(
  saved: boolean,
  isAuthor?: boolean,
  recipe: RecipeDetail = RECIPE,
) {
  globalThis.fetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          recipes: saved ? [{ ...RECIPE, ingredients: [] }] : [],
        }),
    }),
  ) as never
  return render(
    <PrintRecipeContext.Provider value={print}>
      <RecipesProvider>
        <Page isAuthor={isAuthor} recipe={recipe} />
      </RecipesProvider>
    </PrintRecipeContext.Provider>,
  )
}

beforeEach(() => {
  openModal.mockReset()
  jest.mocked(useModals).mockReturnValue({ openModal, closeModal: jest.fn() })
  jest.mocked(useRouter).mockReturnValue({ push: jest.fn() } as never)
  // Saturday, October 10, 2026 at noon
  jest.useFakeTimers({
    now: new Date(2026, 9, 10, 12),
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  })
})

afterEach(() => {
  jest.useRealTimers()
})

// What the More menu offers on phones, once open
async function openMenu() {
  await userEvent.click(
    await screen.findByRole('button', { name: 'More for this recipe' }),
  )
  return within(screen.getByRole('dialog'))
}

function clipboardWorks(works = true) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: jest.fn(() =>
        works ? Promise.resolve() : Promise.reject(new Error('Blocked')),
      ),
    },
  })
}

describe('components/recipe/recipe-actions', () => {
  it('plans a saved recipe, then says where it went', async () => {
    renderPage(true)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Add to plan' }),
    )

    expect(openModal).toHaveBeenCalledWith('AddToPlanModal', {
      recipe: { id: 7, title: 'Cornbread', tags: ['side'] },
      onAdded: expect.any(Function),
    })
    const [[, { onAdded }]] = openModal.mock.calls
    act(() => onAdded({ date: '2026-10-11', slot: 'dinner' }))

    expect(screen.getByText('Added to dinner tomorrow.')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'See your meal plan' }),
    ).toHaveAttribute('href', '/')
  })

  it('lets a member plan and edit a recipe someone in their household made, without its maker’s Delete or whether it’s public', async () => {
    renderPage(true, false, {
      ...RECIPE,
      authorId: 2,
      addedBy: 'Sam',
      editAs: 'member',
    })

    await userEvent.click(
      await screen.findByRole('button', { name: 'Add to plan' }),
    )
    expect(openModal).toHaveBeenCalledWith(
      'AddToPlanModal',
      expect.objectContaining({
        recipe: { id: 7, title: 'Cornbread', tags: ['side'] },
      }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(openModal).toHaveBeenLastCalledWith(
      'RecipeModal',
      expect.objectContaining({ recipe: expect.objectContaining({ id: 7 }) }),
    )
    expect(
      screen.queryByRole('button', { name: 'Delete' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Public')).not.toBeInTheDocument()
    const menu = await openMenu()
    expect(menu.queryByText('Public')).not.toBeInTheDocument()
    expect(menu.getAllByRole('button').map(item => item.textContent)).toEqual([
      'Copy link',
      'Print',
      'Edit',
    ])
  })

  it('plans a recipe a member only saved, leaving it its outside maker’s to change', async () => {
    renderPage(true, false, { ...SOMEONE_ELSES, addedBy: 'Sam' })

    expect(
      await screen.findByRole('button', { name: 'Add to plan' }),
    ).toBeInTheDocument()
    for (const action of ['Edit', 'Delete']) {
      expect(
        screen.queryByRole('button', { name: action }),
      ).not.toBeInTheDocument()
    }
    // A public one's link is still theirs to share
    const menu = await openMenu()
    expect(menu.getAllByRole('button').map(item => item.textContent)).toEqual([
      'Copy link',
      'Print',
    ])
  })

  it('tells the maker an imported recipe stays private, where they’d see whether it’s public', async () => {
    renderPage(true, true, { ...RECIPE, public: false, imported: true })

    const lock = await screen.findByRole('button', { name: LOCK })
    expect(lock).toHaveTextContent(/^Imported$/)
    expect(screen.queryByText('Private')).not.toBeInTheDocument()
    await userEvent.click(lock)
    expect(lock).toHaveAccessibleDescription(
      'Locked because it was imported from another site, so it stays private.',
    )

    // Said in the menu without a press, which would close it
    const menu = await openMenu()
    expect(menu.getByText('Imported')).toBeInTheDocument()
    expect(
      menu.getByText(
        'Locked because it was imported from another site, so it stays private.',
      ),
    ).toHaveClass('sr-only')
    expect(menu.getAllByRole('button').map(item => item.textContent)).toEqual([
      'Share',
      'Print',
      'Edit',
      'Delete',
    ])
  })

  it('shares a copy of the maker’s recipe, from the page', async () => {
    renderPage(true, true, { ...RECIPE, public: false })

    await userEvent.click(await screen.findByRole('button', { name: 'Share' }))

    expect(openModal).toHaveBeenCalledWith('ShareModal', {
      recipe: { id: 7, title: 'Cornbread' },
    })
  })

  it('shares a copy of a public recipe the person saved, made by someone else', async () => {
    renderPage(true, false, SOMEONE_ELSES)

    expect(
      await screen.findByRole('button', { name: 'Share' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Edit' }),
    ).not.toBeInTheDocument()
  })

  it('tells the maker of a copy someone shared that it stays private', async () => {
    renderPage(true, true, { ...RECIPE, public: false, sharedBy: 'Sam' })

    const lock = await screen.findByRole('button', { name: LOCK })
    expect(screen.queryByText('Private')).not.toBeInTheDocument()
    await userEvent.click(lock)
    expect(lock).toHaveAccessibleDescription(
      'Locked because it’s a copy someone shared with you, so it stays private.',
    )
  })

  it('prints for anyone who can see it', async () => {
    renderPage(false, false, SOMEONE_ELSES)

    await userEvent.click(await screen.findByRole('button', { name: 'Print' }))

    expect(print).toHaveBeenCalledTimes(1)
  })

  it('isn’t offered for someone else’s recipe they haven’t saved', async () => {
    renderPage(false, false, SOMEONE_ELSES)

    // Once their recipes have loaded
    await act(() => new Promise(resolve => setTimeout(resolve, 0)))
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/user',
      expect.anything(),
    )
    expect(
      screen.getByRole('button', { name: 'Copy link' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Add to plan' }),
    ).not.toBeInTheDocument()
  })

  describe('on phones', () => {
    it('keeps Add to plan out, and the rest in a More menu', async () => {
      renderPage(true)

      expect(
        await screen.findByRole('button', { name: 'Add to plan' }),
      ).toBeInTheDocument()
      const menu = await openMenu()
      expect(menu.getByText('Public')).toBeInTheDocument()
      expect(menu.getAllByRole('button').map(item => item.textContent)).toEqual(
        ['Copy link', 'Share', 'Print', 'Edit', 'Delete'],
      )

      await userEvent.click(menu.getByRole('button', { name: 'Edit' }))
      expect(openModal).toHaveBeenCalledWith(
        'RecipeModal',
        expect.objectContaining({ recipe: RECIPE }),
      )
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('asks before deleting from the menu', async () => {
      renderPage(true)

      const menu = await openMenu()
      await userEvent.click(menu.getByRole('button', { name: 'Delete' }))

      expect(openModal).toHaveBeenCalledWith(
        'ConfirmationModal',
        expect.objectContaining({ title: 'Delete this recipe?' }),
      )
    })

    it('copies the link from the menu, and says so', async () => {
      clipboardWorks()
      renderPage(true)

      const menu = await openMenu()
      await userEvent.click(menu.getByRole('button', { name: 'Copy link' }))

      expect(await screen.findByText('Link copied.')).toBeInTheDocument()
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        globalThis.location.href,
      )
    })

    it('says when the link couldn’t be copied', async () => {
      clipboardWorks(false)
      renderPage(true)

      const menu = await openMenu()
      await userEvent.click(menu.getByRole('button', { name: 'Copy link' }))

      expect(
        await screen.findByText(
          'Your browser didn’t let Feast Planner copy the link.',
        ),
      ).toBeInTheDocument()
    })

    it('marks a private recipe, which has no link to copy', async () => {
      renderPage(true, true, { ...RECIPE, public: false })

      const menu = await openMenu()
      expect(menu.getByText('Private')).toBeInTheDocument()
      expect(menu.getAllByRole('button').map(item => item.textContent)).toEqual(
        ['Share', 'Print', 'Edit', 'Delete'],
      )
    })

    it('offers only the link and Print on someone else’s recipe', async () => {
      renderPage(false, false, SOMEONE_ELSES)

      const menu = await openMenu()
      expect(menu.queryByText('Public')).not.toBeInTheDocument()
      expect(menu.getAllByRole('button').map(item => item.textContent)).toEqual(
        ['Copy link', 'Print'],
      )
    })

    it('prints from the menu, closing it', async () => {
      renderPage(false, false, { ...SOMEONE_ELSES, public: false })

      // Print is all there is for a private recipe that isn't theirs
      const menu = await openMenu()
      expect(menu.getAllByRole('button').map(item => item.textContent)).toEqual(
        ['Print'],
      )
      await userEvent.click(menu.getByRole('button', { name: 'Print' }))

      expect(print).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })
})
