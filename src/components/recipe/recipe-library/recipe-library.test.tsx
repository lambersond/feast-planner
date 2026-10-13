import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { RecipeLibrary } from './recipe-library'
import { useModals } from '@/hooks/use-modals'
import {
  PlannedMealsProvider,
  useLoadPlannedMeals,
} from '@/hooks/use-planned-meals'
import { RecipesProvider, useLoadRecipes } from '@/hooks/use-recipes'
import type { PlannedMeal } from '@/schemas/meal-plan-schema'
import type { RecipeSummary } from '@/schemas/recipe-schema'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({ redirect: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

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

// 13 tags: dinner on 3, five on 2, then seven on 1
const RECIPES = [
  recipe(1, 'Tomato Soup', ['soup', 'dinner', 'vegetarian']),
  recipe(2, 'Pancakes', ['breakfast', 'sweet']),
  recipe(3, 'Chicken Chili', ['dinner', 'chicken', 'spicy']),
  recipe(4, 'Gazpacho', ['soup', 'summer', 'vegetarian']),
  recipe(5, 'Chicken Caesar Salad', ['lunch', 'chicken', 'salad']),
  recipe(6, 'Fish Tacos', ['dinner', 'fish', 'mexican']),
  recipe(7, 'Banana Bread', ['baking', 'sweet', 'breakfast']),
]

const openModal = jest.fn()

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

type Api = {
  recipes?: RecipeSummary[]
  planned?: PlannedMeal[]
  fail?: boolean
}

function Loaded() {
  useLoadRecipes(true)
  useLoadPlannedMeals(true)
  return <RecipeLibrary />
}

async function renderLibrary({
  recipes = RECIPES,
  planned = [],
  fail,
}: Api = {}) {
  globalThis.fetch = jest.fn((url: string) => {
    if (url === '/api/user') {
      return fail ? json({ error: 'OOPS' }, 500) : json({ recipes })
    }
    if (url.startsWith('/api/meal-plan/history?')) return json({ recipes: [] })
    if (url.startsWith('/api/meal-plan?')) return json({ meals: planned })
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
  render(
    <RecipesProvider>
      <PlannedMealsProvider>
        <Loaded />
      </PlannedMealsProvider>
    </RecipesProvider>,
  )
  await screen.findByRole('heading', { name: 'My recipes', level: 1 })
}

// The recipes shown, in order
const shown = () => screen.queryAllByRole('link').map(link => link.textContent)

const tags = () => within(screen.getByRole('group', { name: 'Filter by tag' }))
const tag = (name: string) =>
  tags().getByRole('button', { name: new RegExp(String.raw`^${name} \d+$`) })
// A recipe's row, by its title
const row = (title: string) =>
  screen.getByRole('link', { name: title }).closest('article') as HTMLElement
const searchBox = () =>
  screen.getByRole('searchbox', { name: 'Search recipes' })

// Cards from the sm breakpoint up, as the screen says
function screenIsLarge(large: boolean) {
  jest.mocked(globalThis.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches: large,
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }) as never,
  )
}

beforeEach(() => {
  openModal.mockReset()
  jest.mocked(useModals).mockReturnValue({ openModal, closeModal: jest.fn() })
  jest.mocked(useSession).mockReturnValue({
    data: { user: { id: 1 }, expires: '' },
    status: 'authenticated',
    update: jest.fn(),
  })
  screenIsLarge(false)
  // Saturday, October 10, 2026 at 9am
  jest.useFakeTimers({
    now: new Date(2026, 9, 10, 9),
    doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'setTimeout'],
  })
})

afterEach(() => {
  jest.useRealTimers()
})

describe('components/recipe/recipe-library', () => {
  it('shows a loader until the recipes are in, then every recipe', async () => {
    const loaded = renderLibrary()
    expect(screen.getByRole('status')).toBeInTheDocument()
    await loaded

    expect(shown()).toEqual(RECIPES.map(({ title }) => title))
    expect(screen.getByText('7 recipes')).toBeInTheDocument()
  })

  it('sends visitors who aren’t signed in home', () => {
    jest
      .mocked(useSession)
      .mockReturnValue({ status: 'unauthenticated' } as never)
    globalThis.fetch = jest.fn() as never
    render(<RecipeLibrary />)

    expect(redirect).toHaveBeenCalledWith('/')
  })

  it('has buttons for All and the 9 most used tags, with their counts', async () => {
    await renderLibrary()

    expect(
      tags()
        .getAllByRole('button')
        .map(button => button.textContent),
    ).toEqual([
      'All 7',
      'dinner 3',
      'breakfast 2',
      'chicken 2',
      'soup 2',
      'sweet 2',
      'vegetarian 2',
      'baking 1',
      'fish 1',
      'lunch 1',
    ])
    expect(tag('All')).toHaveAttribute('aria-pressed', 'true')
  })

  it('filters by a tag, and the tag again shows them all', async () => {
    await renderLibrary()

    await userEvent.click(tag('dinner'))

    expect(shown()).toEqual(['Tomato Soup', 'Chicken Chili', 'Fish Tacos'])
    expect(
      screen.getByText('3 of 7 recipes, tagged dinner'),
    ).toBeInTheDocument()
    expect(tag('dinner')).toHaveAttribute('aria-pressed', 'true')
    expect(tag('All')).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(tag('dinner'))
    expect(shown()).toHaveLength(7)
    expect(screen.getByText('7 recipes')).toBeInTheDocument()

    await userEvent.click(tag('soup'))
    await userEvent.click(tag('All'))
    expect(shown()).toHaveLength(7)
  })

  it('searches the titles and every tag, even ones without a button', async () => {
    await renderLibrary()

    await userEvent.type(searchBox(), 'Chicken')
    expect(shown()).toEqual(['Chicken Chili', 'Chicken Caesar Salad'])
    expect(screen.getByText('2 of 7 recipes')).toBeInTheDocument()

    await userEvent.clear(searchBox())
    await userEvent.type(searchBox(), 'mex')
    expect(shown()).toEqual(['Fish Tacos'])
  })

  it('searches within the chosen tag', async () => {
    await renderLibrary()

    await userEvent.click(tag('dinner'))
    await userEvent.type(searchBox(), 'chicken')

    expect(shown()).toEqual(['Chicken Chili'])
    expect(
      screen.getByText('1 of 7 recipes, tagged dinner'),
    ).toBeInTheDocument()
  })

  it('offers to show them all when nothing matches', async () => {
    await renderLibrary()
    await userEvent.click(tag('soup'))
    await userEvent.type(searchBox(), 'pizza')

    expect(shown()).toEqual([])
    expect(screen.getByText('No recipes match “pizza”')).toBeInTheDocument()
    expect(screen.getByText('0 of 7 recipes, tagged soup')).toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: 'Show all recipes' }),
    )

    expect(shown()).toHaveLength(7)
    expect(searchBox()).toHaveValue('')
    expect(searchBox()).toHaveFocus()
    expect(tag('All')).toHaveAttribute('aria-pressed', 'true')
  })

  it('clears the search with Escape', async () => {
    await renderLibrary()
    await userEvent.type(searchBox(), 'soup')
    expect(shown()).toHaveLength(2)

    await userEvent.keyboard('{Escape}')

    expect(searchBox()).toHaveValue('')
    expect(shown()).toHaveLength(7)
  })

  it('shows rows on phones, without the tags', async () => {
    await renderLibrary()
    // Rows leave out the tags
    expect(screen.queryAllByRole('list', { name: 'Tags' })).toHaveLength(0)
    expect(shown()).toHaveLength(7)
  })

  it('shows cards, with their tags, on larger screens', async () => {
    screenIsLarge(true)
    await renderLibrary()

    expect(screen.getAllByRole('list', { name: 'Tags' })).toHaveLength(7)
    expect(shown()).toHaveLength(7)
  })

  it('says which recipes are on the plan', async () => {
    await renderLibrary({
      planned: [
        { id: 1, recipeId: 3, date: '2026-10-10', slot: 'dinner' },
        { id: 2, recipeId: 2, date: '2026-10-11', slot: 'breakfast' },
      ],
    })

    expect(
      await within(row('Chicken Chili')).findByText('On your plan tonight'),
    ).toBeInTheDocument()
    expect(
      within(row('Pancakes')).getByText('On your plan tomorrow'),
    ).toBeInTheDocument()
    expect(
      within(row('Gazpacho')).queryByText(/On your plan/),
    ).not.toBeInTheDocument()
  })

  it('helps add a first recipe when there are none', async () => {
    await renderLibrary({ recipes: [] })

    expect(screen.getByText('No recipes yet')).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('group', { name: 'Filter by tag' }),
    ).not.toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: 'Add your first recipe' }),
    )
    expect(openModal).toHaveBeenCalledWith('RecipeModal', {})
  })

  it('says when the recipes couldn’t be loaded', async () => {
    await renderLibrary({ fail: true })

    expect(
      screen.getByText(/Your recipes couldn’t be loaded/),
    ).toBeInTheDocument()
    expect(screen.queryByText('No recipes yet')).not.toBeInTheDocument()
  })
})
