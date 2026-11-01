import { act, render, screen } from '@testing-library/react'
import { usePlanToLoad } from './plan-scope'
import {
  useDataApis,
  useLoadRecipes,
  usePublicRecipeCount,
  useRecipes,
  useRecipesStatus,
} from './use-recipes'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import type { RecipeDetail, RecipeSummary } from '@/schemas/types'

jest.mock('./plan-scope', () => ({ usePlanToLoad: jest.fn() }))

// How many times the person has joined or left a household, as plans say
let householdChanges = 0

beforeEach(() => {
  householdChanges = 0
  jest
    .mocked(usePlanToLoad)
    .mockImplementation(() => ({ scope: 'household', householdChanges }))
})

function mockRecipes(...titles: string[]) {
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () =>
      Promise.resolve({
        recipes: titles.map((title, index) => ({ id: index + 1, title })),
      }),
  })
}

function Titles({ enabled }: Readonly<{ enabled: boolean }>) {
  useLoadRecipes(enabled)
  const status = useRecipesStatus()
  const titles = useRecipes().map(recipe => recipe.title)
  return <p>{`${status}: ${titles.join(', ')}`}</p>
}

const renderTitles = (enabled = true) =>
  render(
    <RecipesProvider>
      <Titles enabled={enabled} />
    </RecipesProvider>,
  )

describe('hooks/use-recipes', () => {
  it('loads the recipes once signed in', async () => {
    mockRecipes('Tomato Soup')
    renderTitles()

    expect(await screen.findByText('ready: Tomato Soup')).toBeInTheDocument()
  })

  it('refreshes when the tab comes back into view', async () => {
    mockRecipes('Tomato Soup')
    renderTitles()
    await screen.findByText('ready: Tomato Soup')

    mockRecipes('Tomato Soup', 'Chili')
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(
      await screen.findByText('ready: Tomato Soup, Chili'),
    ).toBeInTheDocument()
  })

  it('keeps the list when a refresh fails', async () => {
    mockRecipes('Tomato Soup')
    renderTitles()
    await screen.findByText('ready: Tomato Soup')

    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500 })
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(screen.getByText('ready: Tomato Soup')).toBeInTheDocument()
  })

  it('reports a failed first load', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline'))
    renderTitles()

    expect(await screen.findByText('error:')).toBeInTheDocument()
  })

  it('loads again when the person joins or leaves a household, keeping the list until then', async () => {
    mockRecipes('Tomato Soup')
    const { rerender } = renderTitles()
    await screen.findByText('ready: Tomato Soup')

    // Joined, so the household's recipes are theirs to plan with too
    mockRecipes('Tomato Soup', 'Lasagna')
    householdChanges = 1
    rerender(
      <RecipesProvider>
        <Titles enabled />
      </RecipesProvider>,
    )

    expect(screen.getByText('ready: Tomato Soup')).toBeInTheDocument()
    expect(
      await screen.findByText('ready: Tomato Soup, Lasagna'),
    ).toBeInTheDocument()
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/user',
      expect.anything(),
    )
  })

  it('forgets the recipes after signing out', async () => {
    mockRecipes('Tomato Soup')
    const { rerender } = renderTitles()
    await screen.findByText('ready: Tomato Soup')

    rerender(
      <RecipesProvider>
        <Titles enabled={false} />
      </RecipesProvider>,
    )

    expect(await screen.findByText('idle:')).toBeInTheDocument()
  })
})

const DETAIL: RecipeDetail = {
  id: 1,
  authorId: 1,
  title: 'Tomato Soup',
  description: '',
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  prepTime: 0,
  cookTime: 0,
  totalTime: 0,
  servings: 0,
  tags: [],
  ingredients: [],
  steps: [],
  public: true,
}

describe('hooks/use-recipes useDataApis', () => {
  let apis: ReturnType<typeof useDataApis>
  let recipes: RecipeSummary[]

  function Library() {
    apis = useDataApis()
    recipes = useRecipes()
    return <p>{`${usePublicRecipeCount(1)} public`}</p>
  }

  beforeEach(() => {
    render(
      <RecipesProvider>
        <Library />
      </RecipesProvider>,
    )
  })

  it('keeps whose another member’s recipe is, and how the person can change it, as the library has it', () => {
    // As a member's edit of Sam's recipe comes back
    act(() =>
      apis.addRecipe({
        ...DETAIL,
        authorId: 2,
        addedBy: 'Sam',
        editAs: 'member',
      }),
    )
    expect(recipes[0]).toMatchObject({
      id: 1,
      addedBy: 'Sam',
      editAs: 'member',
    })

    act(() => apis.replaceRecipe({ ...DETAIL, title: 'Soup', addedBy: '' }))
    expect(recipes[0]).toMatchObject({ id: 1, title: 'Soup' })
    expect(recipes[0]).not.toHaveProperty('addedBy')
  })

  // Only the person's own count against the limit, not their household's
  it('counts only the public recipes the person made', () => {
    act(() => {
      apis.setRecipes([
        { ...DETAIL, id: 1 },
        { ...DETAIL, id: 2, authorId: 2, addedBy: 'Sam' },
        { ...DETAIL, id: 3, public: false },
      ])
    })

    expect(screen.getByText('1 public')).toBeInTheDocument()
  })
})
