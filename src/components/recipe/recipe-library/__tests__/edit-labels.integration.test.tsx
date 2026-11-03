import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { RecipeLibrary } from '../recipe-library'
import { ModalProvider } from '@/components/modals/modal-provider'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { useLoadPlannedMeals } from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import { relabel } from '@/utils/tags'
import type { RecipeSummary } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
  useRouter: () => ({ replace: jest.fn() }),
}))

const PLAN = 'feast-planner:meal-plan:1'

const recipe = (
  id: number,
  title: string,
  tags: string[],
  editAs?: RecipeSummary['editAs'],
): RecipeSummary => ({
  id,
  authorId: editAs === 'maker' ? 1 : id,
  title,
  tags,
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  public: !editAs,
  prepTime: 0,
  cookTime: 0,
  totalTime: 30,
  ...(editAs && { editAs }),
})

// The library as the server keeps it: the person's, a household member's,
// and a public recipe they saved from someone else, which they can't edit
let library: RecipeSummary[]

const json = (body: unknown) =>
  Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })

// The labels API, as its contract says: the recipes the person can edit
// with any of `from` change, and the others in the library are counted
function relabelApi(from: string[], to: string | undefined, apply: boolean) {
  const tagged = library.filter(item => item.tags.some(t => from.includes(t)))
  const editable = tagged.filter(item => item.editAs)
  if (apply) {
    library = library.map(item =>
      item.editAs ? { ...item, tags: relabel(item.tags, from, to) } : item,
    )
  }
  return json({
    changed: editable.length,
    kept: tagged.length - editable.length,
  })
}

function api(url: string, init?: RequestInit) {
  if (url === '/api/user') return json({ recipes: library })
  if (url === '/api/recipe/drafts') return json({ drafts: [] })
  if (url.startsWith('/api/meal-plan/history?')) return json({ recipes: [] })
  if (url.startsWith('/api/meal-plan?')) return json({ meals: [] })
  if (url === '/api/recipe/tags' && init?.method === 'PATCH') {
    const { from, to } = JSON.parse(init.body as string)
    return relabelApi(from, to, true)
  }
  if (url.startsWith('/api/recipe/tags?')) {
    const query = new URLSearchParams(url.split('?', 2)[1])
    return relabelApi(query.getAll('from'), query.get('to') ?? undefined, false)
  }
  return Promise.reject(new Error(`Unexpected fetch: ${url}`))
}

function Loaded() {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  return <RecipeLibrary />
}

const renderLibrary = () =>
  render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <ModalProvider>
          <Loaded />
        </ModalProvider>
      </PlannedMealsProvider>
    </RecipesProvider>,
  )

const button = (name: string) => screen.getByRole('button', { name })
const tagButton = (name: string) =>
  within(screen.getByRole('group', { name: 'Filter by tag' })).getByRole(
    'button',
    { name },
  )

beforeEach(() => {
  library = [
    recipe(1, 'Tomato Soup', ['main-dish', 'soup', 'main dish'], 'maker'),
    { ...recipe(2, 'Lasagna', ['main-dish'], 'member'), addedBy: 'Sam' },
    recipe(3, 'Shakshuka', ['main-dish', 'breakfast']),
    recipe(4, 'Pancakes', ['breakfast'], 'maker'),
  ]
  localStorage.clear()
  localStorage.setItem(
    PLAN,
    JSON.stringify({ tags: ['main-dish', 'soup'], exclude: ['breakfast'] }),
  )
  jest.mocked(useSession).mockReturnValue({
    data: { user: { id: 1 }, expires: '' },
    status: 'authenticated',
    update: jest.fn(),
  })
  globalThis.fetch = jest.fn(api) as never
})

describe('editing labels on My recipes', () => {
  it('merges a label on the recipes the person can edit, and the library and planner follow', async () => {
    renderLibrary()
    await userEvent.click(
      await screen.findByRole('button', { name: 'main-dish 3' }),
    )

    await userEvent.click(button('Edit labels'))
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Edit labels' }),
    )
    await userEvent.click(
      dialog.getByRole('checkbox', { name: 'main-dish, 3 recipes' }),
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Next' }))
    await userEvent.type(
      dialog.getByRole('combobox', { name: 'Label to change them to' }),
      'Main Dish{Enter}',
    )
    expect(
      await dialog.findByText(
        'Change “main-dish” to “main dish” on 2 recipes.',
      ),
    ).toBeInTheDocument()
    expect(
      dialog.getByText('1 recipe saved from others keeps its labels.'),
    ).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Change labels' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(button('Edit labels')).toHaveFocus()
    expect(screen.getByRole('status')).toHaveTextContent('Changed 2 recipes.')
    // Each recipe has the label once, and the saved one keeps its own, which
    // the filter still shows
    expect(
      await screen.findByRole('button', { name: 'main dish 2' }),
    ).toBeInTheDocument()
    expect(tagButton('main-dish 1')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('1 of 4 recipes, tagged main-dish')).toBeVisible()
    expect(library.map(item => item.tags)).toEqual([
      ['main dish', 'soup'],
      ['main dish'],
      ['main-dish', 'breakfast'],
      ['breakfast'],
    ])
    // The planner's choices on this device have the label it was changed to,
    // beside the one the saved recipe keeps, so it's still picked
    expect(JSON.parse(localStorage.getItem(PLAN) ?? '{}')).toEqual(
      expect.objectContaining({
        tags: ['main-dish', 'soup', 'main dish'],
        exclude: ['breakfast'],
      }),
    )
  })

  it('moves focus to the search box as the last label goes, with the button that edits them', async () => {
    library = [
      recipe(1, 'Toast', ['quick'], 'maker'),
      recipe(2, 'Eggs', ['quick'], 'maker'),
    ]
    renderLibrary()

    await userEvent.click(
      await screen.findByRole('button', { name: 'Edit labels' }),
    )
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Edit labels' }),
    )
    await userEvent.click(
      dialog.getByRole('checkbox', { name: 'quick, 2 recipes' }),
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Next' }))
    await userEvent.click(
      dialog.getByRole('radio', { name: 'Remove from recipes' }),
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Next' }))
    await userEvent.click(
      await dialog.findByRole('button', { name: 'Remove labels' }),
    )

    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Edit labels' }),
      ).not.toBeInTheDocument(),
    )
    expect(
      screen.getByRole('searchbox', { name: 'Search recipes' }),
    ).toHaveFocus()
  })
})
