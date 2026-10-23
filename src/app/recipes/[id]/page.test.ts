/** @jest-environment node */
import { generateMetadata } from './page'
import { SHARE_LOGO } from '@/constants'
import { getSessionUserId } from '@/lib/auth'
import { recipeService } from '@/server/recipe'

jest.mock('@/lib/auth', () => ({ getSessionUserId: jest.fn() }))
jest.mock('@/server/recipe', () => ({
  recipeService: { getRecipe: jest.fn() },
}))
jest.mock('@/components/recipe/recipe-details', () => ({
  RecipeDetails: () => {},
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

beforeEach(() => {
  jest.mocked(getSessionUserId).mockResolvedValue(1 as never)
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
