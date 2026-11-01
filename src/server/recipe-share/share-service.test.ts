/** @jest-environment node */
import { createHash } from 'node:crypto'
import { after } from 'next/server'
import * as repository from './share-repository'
import {
  addCopy,
  deleteEndedShares,
  openShare,
  shareRecipe,
  stopLink,
  stopSharing,
} from './share-service'
import { recipeService } from '@/server/recipe'
import * as recipeRepository from '@/server/recipe/recipe-repository'
import { recipeImageService } from '@/server/recipe-image'
import type { RecipeDetail } from '@/schemas/types'

jest.mock('server-only', () => ({}))
jest.mock('next/server', () => ({ after: jest.fn() }))
jest.mock('./share-repository', () => ({
  changeSharesOf: jest.fn(),
  findWorking: jest.fn(),
  countMadeSince: jest.fn(),
  createShare: jest.fn(),
  endShares: jest.fn(),
  endShare: jest.fn(),
  findOpen: jest.fn(),
  deleteEnded: jest.fn(),
}))
jest.mock('@/server/recipe', () => ({
  recipeService: { getRecipe: jest.fn() },
}))
jest.mock('@/server/recipe/recipe-repository', () => ({
  findSaversOf: jest.fn(),
  createCopy: jest.fn(),
  findCopyFrom: jest.fn(),
}))
jest.mock('@/server/recipe-image', () => ({
  recipeImageService: {
    copyPhoto: jest.fn(),
    stillThere: jest.fn(),
    deletePhotos: jest.fn(),
  },
}))

const repo = jest.mocked(repository)
const recipes = jest.mocked(recipeRepository)
const images = jest.mocked(recipeImageService)
const getRecipe = jest.mocked(recipeService.getRecipe)

// The transaction someone's changes to their links are made in, in turn
const TX = { transaction: 'shares' } as never
const SHARER = 7
const ADDER = 8
const NOW = new Date('2026-11-01T12:00:00.000Z')
const DAY_MS = 86_400_000
const PHOTO =
  'https://abc123.public.blob.vercel-storage.com/recipe-photos/a-Xy7Qe2.jpg'
const COPIED =
  'https://abc123.public.blob.vercel-storage.com/recipe-photos/b-Pq3Rt8.jpg'

// What a recipe's page shows of it
const KEPT = {
  title: 'Tomato Soup',
  description: 'Bright and quick.',
  sourceUrl: 'https://soup.example.com/tomato',
  sourceName: 'Soup Site',
  prepTime: 10,
  cookTime: 30,
  totalTime: 40,
  servings: 4,
  calories: 180,
  tags: ['soup'],
  ingredients: [
    { quantity: '2 lbs', name: 'tomatoes' },
    { quantity: '', name: 'salt', section: 'To finish' },
  ],
  steps: [{ text: 'Roast.' }, { text: 'Blend.' }],
}

const recipe = (changes: Partial<RecipeDetail> = {}): RecipeDetail => ({
  id: 1,
  authorId: SHARER,
  ...KEPT,
  imageUrl: PHOTO,
  public: false,
  imported: true,
  editAs: 'maker',
  ...changes,
})

const sha256 = (text: string) =>
  createHash('sha256').update(text).digest('base64url')

// The token in a link's path
const tokenIn = (path: string) => path.replace('/share/', '')

// A link as opening it finds it
const openRow = (changes: Record<string, unknown> = {}) => ({
  id: 30,
  sharerId: SHARER,
  snapshot: KEPT,
  imageUrl: PHOTO,
  imported: true,
  sharer: { name: 'Sam Smith' },
  ...changes,
})

const TOKEN = 'a'.repeat(43)

// Runs what was left for after the answer, as Next does once it's sent
const afterAnswer = () =>
  Promise.all(
    jest
      .mocked(after)
      .mock.calls.map(([task]) => (typeof task === 'function' ? task() : task)),
  )

beforeEach(() => {
  process.env.NEXTAUTH_SECRET = 'a-long-random-session-secret'
  repo.changeSharesOf.mockImplementation((_sharer, change) => change(TX))
  repo.findWorking.mockImplementation(async () => {})
  repo.countMadeSince.mockResolvedValue(0)
  repo.createShare.mockImplementation(async (_db, share) => ({
    expiresAt: share.expiresAt,
  }))
  recipes.findSaversOf.mockResolvedValue([])
  recipes.findCopyFrom.mockImplementation(async () => {})
  images.stillThere.mockImplementation(async url => url)
  images.deletePhotos.mockResolvedValue(1)
})

afterEach(() => {
  delete process.env.NEXTAUTH_SECRET
})

describe('server/recipe-share/share-service', () => {
  describe('shareRecipe', () => {
    it.each([
      ['their private recipe', recipe()],
      ['their public recipe', recipe({ public: true, imported: false })],
    ])('makes a link for the maker of %s', async (_, made) => {
      getRecipe.mockResolvedValue(made)

      await expect(shareRecipe(SHARER, 1, NOW)).resolves.toMatchObject({
        path: expect.stringMatching(/^\/share\/[\w-]{43}$/),
      })
      expect(getRecipe).toHaveBeenCalledWith(1, SHARER)
    })

    it('makes a link for someone who saved a public recipe', async () => {
      getRecipe.mockResolvedValue(
        recipe({ authorId: 99, public: true, editAs: undefined }),
      )
      recipes.findSaversOf.mockResolvedValue([SHARER])

      await expect(shareRecipe(SHARER, 1, NOW)).resolves.toHaveProperty('path')
      expect(recipes.findSaversOf).toHaveBeenCalledWith(1, [SHARER])
    })

    it.each([
      [
        'a recipe someone in their household made',
        recipe({ authorId: 99, editAs: 'member', addedBy: 'Alex' }),
      ],
      [
        'a public recipe they didn’t save',
        recipe({ authorId: 99, public: true, editAs: undefined }),
      ],
    ])('refuses to share %s', async (_, seen) => {
      getRecipe.mockResolvedValue(seen)

      await expect(shareRecipe(SHARER, 1, NOW)).resolves.toEqual({
        error: 'NOT_ALLOWED',
        message: 'Only whoever made this recipe can share a copy of it.',
      })
      expect(repo.createShare).not.toHaveBeenCalled()
    })

    it('treats a recipe they can’t see as not found', async () => {
      getRecipe.mockImplementation(async () => {})

      await expect(shareRecipe(SHARER, 1, NOW)).resolves.toMatchObject({
        error: 'NOT_FOUND',
      })
      expect(repo.changeSharesOf).not.toHaveBeenCalled()
    })

    it('keeps the recipe as it is now, for 30 days, with only its token’s hash', async () => {
      getRecipe.mockResolvedValue(recipe({ addedBy: '', public: false }))

      const link = await shareRecipe(SHARER, 1, NOW)

      const token = tokenIn((link as { path: string }).path)
      const [db, kept] = repo.createShare.mock.calls[0]
      expect(db).toBe(TX)
      expect(kept).toEqual({
        tokenHash: sha256(token),
        seed: expect.any(String),
        recipeId: 1,
        sharerId: SHARER,
        snapshot: KEPT,
        imageUrl: PHOTO,
        imported: true,
        expiresAt: new Date(NOW.getTime() + 30 * DAY_MS),
      })
      // The token itself isn't kept, so the database gives nobody a link
      expect(JSON.stringify(kept)).not.toContain(token)
      expect(link).toEqual({
        path: `/share/${token}`,
        expiresAt: '2026-12-01T12:00:00.000Z',
      })
    })

    it('makes each link’s token at random', async () => {
      getRecipe.mockResolvedValue(recipe())

      const first = await shareRecipe(SHARER, 1, NOW)
      const second = await shareRecipe(SHARER, 1, NOW)

      expect(first).not.toEqual(second)
    })

    it('gives the link that still works again, in turn with their other links', async () => {
      getRecipe.mockResolvedValue(recipe())
      const made = (await shareRecipe(SHARER, 1, NOW)) as { path: string }
      const [, kept] = repo.createShare.mock.calls[0]
      repo.createShare.mockClear()
      const expiresAt = new Date('2026-11-20T08:00:00.000Z')
      repo.findWorking.mockResolvedValue({ id: 30, ...kept, expiresAt })

      await expect(shareRecipe(SHARER, 1, NOW)).resolves.toEqual({
        path: made.path,
        expiresAt: '2026-11-20T08:00:00.000Z',
      })
      expect(repo.changeSharesOf).toHaveBeenCalledWith(
        SHARER,
        expect.any(Function),
      )
      expect(repo.findWorking).toHaveBeenCalledWith(TX, SHARER, 1, NOW)
      expect(repo.createShare).not.toHaveBeenCalled()
    })

    it('ends a link it can’t show again, as after the secret changed, and makes another', async () => {
      getRecipe.mockResolvedValue(recipe())
      repo.findWorking.mockResolvedValue({
        id: 30,
        seed: 'seed-from-before',
        tokenHash: 'hash-of-a-token-made-with-the-old-secret',
        expiresAt: new Date('2026-11-20T08:00:00.000Z'),
      })

      await expect(shareRecipe(SHARER, 1, NOW)).resolves.toHaveProperty('path')
      expect(repo.endShares).toHaveBeenCalledWith(SHARER, 1, NOW, TX)
      expect(repo.createShare).toHaveBeenCalled()
    })

    it('refuses a new link once they’ve made 20 today, stopped ones too', async () => {
      getRecipe.mockResolvedValue(recipe())
      repo.countMadeSince.mockResolvedValue(20)

      await expect(shareRecipe(SHARER, 1, NOW)).resolves.toEqual({
        error: 'SHARE_LIMIT',
        message: 'You can make up to 20 share links a day. Try again tomorrow.',
      })
      expect(repo.countMadeSince).toHaveBeenCalledWith(
        TX,
        SHARER,
        new Date(NOW.getTime() - DAY_MS),
      )
      expect(repo.createShare).not.toHaveBeenCalled()
    })
  })

  it('stops the person’s own link to a recipe, as of now', async () => {
    await stopSharing(SHARER, 1, NOW)

    expect(repo.endShares).toHaveBeenCalledWith(SHARER, 1, NOW)
  })

  it('stops a link from its page for whoever made it, found by its token’s hash, whatever became of its recipe', async () => {
    await stopLink(SHARER, TOKEN, NOW)

    // Found by who made it, not by its recipe, which they may not share now
    expect(repo.endShare).toHaveBeenCalledWith(sha256(TOKEN), SHARER, NOW)
    expect(getRecipe).not.toHaveBeenCalled()
  })

  describe('openShare', () => {
    it('finds a link by its token’s hash, while it works', async () => {
      repo.findOpen.mockResolvedValue(openRow())

      await openShare(TOKEN, ADDER, NOW)

      expect(repo.findOpen).toHaveBeenCalledWith(sha256(TOKEN), NOW)
    })

    it('shows the recipe as it was kept, and who shared it by first name', async () => {
      repo.findOpen.mockResolvedValue(openRow())

      await expect(openShare(TOKEN, ADDER, NOW)).resolves.toEqual({
        status: 'open',
        recipe: { ...KEPT, imageUrl: PHOTO, sharedBy: 'Sam' },
        viewer: { is: 'new' },
      })
    })

    it('leaves out a photo that’s been deleted since', async () => {
      repo.findOpen.mockResolvedValue(openRow())
      images.stillThere.mockResolvedValue('')

      const view = await openShare(TOKEN, ADDER, NOW)

      expect(view).toMatchObject({ recipe: { imageUrl: '' } })
      expect(images.stillThere).toHaveBeenCalledWith(PHOTO)
    })

    it.each([
      ['someone signed out', undefined, { is: 'signed-out' }],
      ['whoever shared it', SHARER, { is: 'sharer' }],
    ])('tells %s what they can do', async (_, viewerId, viewer) => {
      repo.findOpen.mockResolvedValue(openRow())

      await expect(openShare(TOKEN, viewerId, NOW)).resolves.toMatchObject({
        viewer,
      })
      expect(recipes.findCopyFrom).not.toHaveBeenCalled()
    })

    it('points someone who added it already to their copy', async () => {
      repo.findOpen.mockResolvedValue(openRow())
      recipes.findCopyFrom.mockResolvedValue({ id: 55 })

      await expect(openShare(TOKEN, ADDER, NOW)).resolves.toMatchObject({
        viewer: { is: 'added', copyId: 55 },
      })
      expect(recipes.findCopyFrom).toHaveBeenCalledWith(ADDER, 30)
    })

    it('says someone with no name shared it', async () => {
      repo.findOpen.mockResolvedValue(openRow({ sharer: { name: '  ' } }))

      await expect(openShare(TOKEN, ADDER, NOW)).resolves.toMatchObject({
        recipe: { sharedBy: 'someone' },
      })
    })

    it.each([
      ['that ended, was stopped or never was', TOKEN, undefined],
      ['whose recipe can’t be read as one', TOKEN, openRow({ snapshot: {} })],
    ])('says a link %s is gone', async (_, token, found) => {
      repo.findOpen.mockResolvedValue(found)

      await expect(openShare(token, ADDER, NOW)).resolves.toEqual({
        status: 'gone',
      })
    })

    it('doesn’t look up what can’t be a token', async () => {
      await expect(openShare('not a token', ADDER, NOW)).resolves.toEqual({
        status: 'gone',
      })
      expect(repo.findOpen).not.toHaveBeenCalled()
    })
  })

  describe('addCopy', () => {
    beforeEach(() => {
      repo.findOpen.mockResolvedValue(openRow())
      images.copyPhoto.mockResolvedValue({ imageUrl: COPIED, imageId: 70 })
      recipes.createCopy.mockResolvedValue({ id: 55 } as never)
    })

    it('adds a private copy of the recipe as kept, marked as shared and imported, with a copy of its photo', async () => {
      await expect(addCopy(ADDER, TOKEN, NOW)).resolves.toEqual({
        id: 55,
        added: true,
      })

      expect(images.copyPhoto).toHaveBeenCalledWith(ADDER, PHOTO)
      expect(recipes.createCopy).toHaveBeenCalledWith(
        ADDER,
        { ...KEPT, imageUrl: COPIED, public: false, imported: true },
        70,
        { shareId: 30, sharedBy: 'Sam' },
      )
    })

    it('gives the copy added before, adding no other', async () => {
      recipes.findCopyFrom.mockResolvedValue({ id: 54 })

      await expect(addCopy(ADDER, TOKEN, NOW)).resolves.toEqual({
        id: 54,
        added: false,
      })
      expect(images.copyPhoto).not.toHaveBeenCalled()
      expect(recipes.createCopy).not.toHaveBeenCalled()
    })

    it('doesn’t let whoever shared it add it', async () => {
      await expect(addCopy(SHARER, TOKEN, NOW)).resolves.toMatchObject({
        error: 'OWN_SHARE',
      })
      expect(recipes.createCopy).not.toHaveBeenCalled()
    })

    it('adds nothing from a link that’s gone', async () => {
      repo.findOpen.mockImplementation(async () => {})

      await expect(addCopy(ADDER, TOKEN, NOW)).resolves.toEqual({
        error: 'SHARE_GONE',
        message: 'This link has expired or was turned off.',
      })
      expect(images.copyPhoto).not.toHaveBeenCalled()
    })

    it('deletes the photo copied for it when the copy can’t be saved', async () => {
      recipes.createCopy.mockRejectedValue(new Error('database down'))

      await expect(addCopy(ADDER, TOKEN, NOW)).rejects.toThrow('database down')
      await afterAnswer()
      expect(images.deletePhotos).toHaveBeenCalledWith([
        { id: 70, url: COPIED },
      ])
    })

    it('gives the copy added at once from somewhere else, deleting this one’s photo', async () => {
      recipes.createCopy.mockImplementation(async () => {})
      recipes.findCopyFrom
        .mockImplementationOnce(async () => {})
        .mockResolvedValueOnce({ id: 54 })

      await expect(addCopy(ADDER, TOKEN, NOW)).resolves.toEqual({
        id: 54,
        added: false,
      })
      await afterAnswer()
      expect(images.deletePhotos).toHaveBeenCalledWith([
        { id: 70, url: COPIED },
      ])
    })

    it('deletes nothing when the copy has no photo of its own', async () => {
      images.copyPhoto.mockResolvedValue({ imageUrl: '' })
      recipes.createCopy.mockRejectedValue(new Error('database down'))

      await expect(addCopy(ADDER, TOKEN, NOW)).rejects.toThrow()
      expect(after).not.toHaveBeenCalled()
    })
  })

  it('deletes links that ended, once they’re a day old', async () => {
    repo.deleteEnded.mockResolvedValue(4)

    await expect(deleteEndedShares(NOW)).resolves.toEqual({ deleted: 4 })
    expect(repo.deleteEnded).toHaveBeenCalledWith(
      NOW,
      new Date(NOW.getTime() - DAY_MS),
    )
  })
})
