/** @jest-environment node */
import ShareRoute, { generateMetadata } from './page'
import { getSessionUserId } from '@/lib/auth'
import { recipeShareService } from '@/server/recipe-share'

jest.mock('@/lib/auth', () => ({ getSessionUserId: jest.fn() }))
jest.mock('@/server/recipe-share', () => ({
  recipeShareService: { openShare: jest.fn() },
}))
jest.mock('@/components/recipe/share-page', () => ({ SharePage: () => {} }))

const TOKEN = 'a'.repeat(43)
const params = Promise.resolve({ token: TOKEN })
const open = jest.mocked(recipeShareService.openShare)

const OPEN = {
  status: 'open',
  recipe: { title: 'Tomato Soup' },
  viewer: { is: 'new' },
} as never

beforeEach(() => {
  jest.mocked(getSessionUserId).mockResolvedValue(8)
})

describe('app/share/[token]', () => {
  it.each([
    [
      'names the recipe of a link that works',
      OPEN,
      'Tomato Soup | Feast Planner',
    ],
    [
      'names no recipe for a link that’s gone',
      { status: 'gone' } as never,
      'Shared recipe | Feast Planner',
    ],
  ])('%s, and keeps the page out of search engines', async (_, view, title) => {
    open.mockResolvedValue(view)

    await expect(generateMetadata({ params })).resolves.toEqual({
      title,
      robots: { index: false, follow: false },
    })
  })

  it('opens the link for whoever’s signed in', async () => {
    open.mockResolvedValue(OPEN)

    const page = await ShareRoute({ params })

    expect(open).toHaveBeenCalledWith(TOKEN, 8)
    expect(page.props).toEqual({ view: OPEN, token: TOKEN })
  })
})
