/** @jest-environment node */
import RecipePage, { generateMetadata } from './page'
import { PrintableRecipeDetails } from '@/components/recipe/recipe-details'
import { SHARE_LOGO } from '@/constants'
import { getSessionUserId } from '@/lib/auth'
import { planScopeFor } from '@/server/household/plan-scope'
import { swapService } from '@/server/pantry'
import { recipeService } from '@/server/recipe'

jest.mock('@/lib/auth', () => ({ getSessionUserId: jest.fn() }))
jest.mock('@/server/recipe', () => ({
  recipeService: { getRecipe: jest.fn() },
}))
jest.mock('@/server/household/plan-scope', () => ({ planScopeFor: jest.fn() }))
jest.mock('@/server/pantry', () => ({ swapService: { viewsFor: jest.fn() } }))
jest.mock('@/components/recipe/recipe-details', () => ({
  PrintableRecipeDetails: () => {},
}))

const recipe = {
  id: 5,
  authorId: 1,
  title: 'Tomato Soup',
  description: 'A winter soup.',
  imageUrl: 'https://soup.example.com/soup.jpg',
  public: true,
}

function found(changes: Partial<typeof recipe> = {}) {
  jest
    .mocked(recipeService.getRecipe)
    .mockResolvedValue({ ...recipe, ...changes } as never)
}

const metadataFor = (id = '5') =>
  generateMetadata({ params: Promise.resolve({ id }) })

const pageFor = (id = '5') => RecipePage({ params: Promise.resolve({ id }) })

// The household's kitchen, and the swaps it keeps for the recipe
const KITCHEN = { name: 'household', userId: 1, householdId: 40 } as const
const SWAPS = { household: true, needs: [], byLine: [], gone: [] }

beforeEach(() => {
  jest.mocked(getSessionUserId).mockResolvedValue(1 as never)
  jest.mocked(planScopeFor).mockResolvedValue(KITCHEN)
  jest.mocked(swapService.viewsFor).mockResolvedValue(new Map([[5, SWAPS]]))
})

describe('app/recipes/[id] metadata', () => {
  it('shares a public recipe with its photo, shown large', async () => {
    found()

    await expect(metadataFor()).resolves.toEqual({
      title: 'Tomato Soup | Feast Planner',
      description: 'A winter soup.',
      openGraph: {
        type: 'article',
        url: '/recipes/5',
        siteName: 'Feast Planner',
        title: 'Tomato Soup',
        description: 'A winter soup.',
        images: ['https://soup.example.com/soup.jpg'],
      },
      twitter: { card: 'summary_large_image' },
    })
  })

  it('shares the logo for a recipe without a photo', async () => {
    found({ imageUrl: '' })

    const metadata = await metadataFor()

    expect(metadata.openGraph?.images).toEqual([SHARE_LOGO])
    expect(metadata.twitter).toEqual({ card: 'summary' })
  })

  it('keeps private recipes out of search and share previews', async () => {
    found({ public: false })

    const metadata = await metadataFor()

    expect(metadata.robots).toEqual({ index: false, follow: false })
    expect(metadata.openGraph).toBeUndefined()
  })

  it('says when there’s no such recipe', async () => {
    jest.mocked(recipeService.getRecipe).mockResolvedValue(undefined as never)

    await expect(metadataFor('99')).resolves.toEqual({
      title: 'Recipe not found | Feast Planner',
    })
  })
})

describe('app/recipes/[id] page', () => {
  it('gives the author their recipe with its author-only actions', async () => {
    found()

    const page = await pageFor()

    // Its page, and what prints in its place
    expect(page.type).toBe(PrintableRecipeDetails)
    expect(page.props).toEqual({
      recipe: { ...recipe },
      isAuthor: true,
      signedIn: true,
      yourSwaps: SWAPS,
    })
    expect(recipeService.getRecipe).toHaveBeenCalledWith(5, 1)
  })

  it('gives the swaps the person’s kitchen keeps for the recipe, as planScopeFor gives it', async () => {
    found()

    await pageFor()

    expect(planScopeFor).toHaveBeenCalledWith(1)
    expect(swapService.viewsFor).toHaveBeenCalledWith(KITCHEN, [recipe])
  })

  it('reads no swaps, and gives none, for someone signed out', async () => {
    jest.mocked(getSessionUserId).mockResolvedValue(undefined as never)
    found()

    const page = await pageFor()

    expect(page.props.signedIn).toBe(false)
    expect(page.props.yourSwaps).toBeUndefined()
    expect(planScopeFor).not.toHaveBeenCalled()
    expect(swapService.viewsFor).not.toHaveBeenCalled()
  })

  it('gives a member another member’s recipe saying whose, without the author’s actions', async () => {
    jest.mocked(getSessionUserId).mockResolvedValue(2 as never)
    jest
      .mocked(recipeService.getRecipe)
      .mockResolvedValue({ ...recipe, addedBy: 'Sam' } as never)

    const page = await pageFor()

    expect(page.props).toEqual({
      recipe: { ...recipe, addedBy: 'Sam' },
      isAuthor: false,
      signedIn: true,
      yourSwaps: SWAPS,
    })
    expect(recipeService.getRecipe).toHaveBeenCalledWith(5, 2)
  })
})
