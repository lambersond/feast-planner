import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { RecipeLibrary } from '../recipe-library'
import { ModalProvider } from '@/components/modals/modal-provider'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { useLoadPlannedMeals } from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import { addTags } from '@/utils/tags'
import type { RecipeSummary } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
  useRouter: () => ({ replace: jest.fn() }),
}))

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

// 19 labels, so it takes one more at most
const BIG = [
  'dinner',
  ...Array.from({ length: 18 }, (_, index) => `big ${index + 1}`),
]

// The library as the server keeps it: the person's, a household member's,
// and a public recipe they saved from someone else, which they can't edit
let library: RecipeSummary[]

const json = (body: unknown) =>
  Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })

// The API for adding labels, as its contract says: those of the recipes the
// person can edit take the labels they lack, as many as fit, and the rest
// are counted as kept
function addApi(recipeIds: number[], add: string[], apply: boolean) {
  const counts = { changed: 0, unchanged: 0, full: 0, noRoom: 0, kept: 0 }
  library = library.map(item => {
    if (!recipeIds.includes(item.id)) return item
    if (!item.editAs) {
      counts.kept++
      return item
    }
    const missing = add.filter(tag => !item.tags.includes(tag)).length
    const tags = addTags(item.tags, add)
    const taken = tags.length - item.tags.length
    if (missing === 0) counts.unchanged++
    if (taken < missing) counts.full++
    if (taken > 0) counts.changed++
    else if (missing > 0) counts.noRoom++
    return apply ? { ...item, tags } : item
  })
  return json(counts)
}

function api(url: string, init?: RequestInit) {
  if (url === '/api/user') return json({ recipes: library })
  if (url === '/api/recipe/drafts') return json({ drafts: [] })
  if (url.startsWith('/api/meal-plan/history?')) return json({ recipes: [] })
  if (url.startsWith('/api/meal-plan?')) return json({ meals: [] })
  if (url === '/api/recipe/tags/add' && init?.method === 'POST') {
    const { recipeIds, add } = JSON.parse(init.body as string)
    return addApi(recipeIds, add, true)
  }
  if (url.startsWith('/api/recipe/tags/add?')) {
    const query = new URLSearchParams(url.split('?', 2)[1])
    return addApi(query.getAll('id').map(Number), query.getAll('add'), false)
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
const bar = () =>
  within(screen.getByRole('region', { name: 'Selected recipes' }))
const tagButton = (name: string) =>
  within(screen.getByRole('group', { name: 'Filter by tag' })).getByRole(
    'button',
    { name },
  )
const tagsOf = (title: string) =>
  library.find(item => item.title === title)?.tags

beforeEach(() => {
  library = [
    recipe(1, 'Tomato Soup', ['soup', 'dinner'], 'maker'),
    recipe(2, 'Stew', ['dinner', 'quick', 'weeknight'], 'maker'),
    { ...recipe(3, 'Lasagna', ['dinner'], 'member'), addedBy: 'Sam' },
    recipe(4, 'Big Roast', BIG, 'maker'),
    recipe(5, 'Shakshuka', ['breakfast', 'dinner']),
    recipe(6, 'Pancakes', ['breakfast'], 'maker'),
  ]
  jest.mocked(useSession).mockReturnValue({
    data: { user: { id: 1 }, expires: '' },
    status: 'authenticated',
    update: jest.fn(),
  })
  globalThis.fetch = jest.fn(api) as never
})

describe('adding labels to recipes on My recipes', () => {
  it('adds a label there is and a new one to the recipes selected, and the library follows', async () => {
    renderLibrary()
    await userEvent.click(await screen.findByRole('button', { name: 'Select' }))

    // Every dinner the person can edit, though the search then shows others
    await userEvent.click(tagButton('dinner 5'))
    await userEvent.click(
      bar().getByRole('button', { name: 'Select all shown' }),
    )
    await userEvent.click(tagButton('All 6'))
    expect(bar().getByText('4 selected')).toBeInTheDocument()
    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Search recipes' }),
      'soup',
    )
    expect(bar().getByText('4 selected, 3 not shown')).toBeInTheDocument()

    await userEvent.click(bar().getByRole('button', { name: 'Add labels' }))
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Add labels' }),
    )
    const field = dialog.getByRole('combobox', { name: 'Labels' })
    await userEvent.type(field, 'qu')
    await userEvent.click(screen.getByRole('option', { name: 'quick' }))
    await userEvent.type(field, 'Weeknight{Enter}')
    await userEvent.click(dialog.getByRole('button', { name: 'Next' }))

    expect(
      await dialog.findByText('Add “quick” and “weeknight” to 3 recipes.'),
    ).toBeInTheDocument()
    expect(dialog.getByText('1 recipe already has them.')).toBeInTheDocument()
    expect(
      dialog.getByText(
        '1 recipe would go over 20 labels, so not all will be added to it.',
      ),
    ).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Add labels' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Added labels to 3 recipes.',
    )
    expect(tagsOf('Tomato Soup')).toEqual([
      'soup',
      'dinner',
      'quick',
      'weeknight',
    ])
    expect(tagsOf('Stew')).toEqual(['dinner', 'quick', 'weeknight'])
    expect(tagsOf('Lasagna')).toEqual(['dinner', 'quick', 'weeknight'])
    expect(tagsOf('Big Roast')).toEqual([...BIG, 'quick'])
    expect(tagsOf('Shakshuka')).toEqual(['breakfast', 'dinner'])
    // The filter has the labels added, and the same recipes stay selected,
    // ready for another
    expect(await screen.findByRole('button', { name: 'quick 4' })).toBeVisible()
    expect(tagButton('weeknight 3')).toBeVisible()
    expect(bar().getByText('4 selected, 3 not shown')).toBeInTheDocument()
    expect(bar().getByRole('button', { name: 'Add labels' })).toHaveFocus()
    expect(button('Select')).toHaveAttribute('aria-pressed', 'true')
  })
})
