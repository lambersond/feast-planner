/** @jest-environment node */
import { NextRequest } from 'next/server'
import { GET } from './route'
import { deleteOldAiReads } from '@/server/ai'
import { recipeImageService } from '@/server/recipe-image'
import { recipeShareService } from '@/server/recipe-share'
import { swapIdeasService } from '@/server/swap-ideas'

jest.mock('@/server/ai', () => ({ deleteOldAiReads: jest.fn() }))
jest.mock('@/server/recipe-image', () => ({
  recipeImageService: { deleteUnusedPhotos: jest.fn() },
}))
jest.mock('@/server/recipe-share', () => ({
  recipeShareService: { deleteEndedShares: jest.fn() },
}))
jest.mock('@/server/swap-ideas', () => ({
  swapIdeasService: { deleteOldSwapIdeas: jest.fn() },
}))

const SECRET = 'a-long-random-cron-secret'

const run = (authorization?: string) =>
  GET(
    new NextRequest('http://localhost/api/cron/photos', {
      headers: authorization ? { authorization } : {},
    }),
  )

beforeEach(() => {
  process.env.CRON_SECRET = SECRET
  jest
    .mocked(recipeImageService.deleteUnusedPhotos)
    .mockResolvedValue({ deleted: 2 })
  jest
    .mocked(recipeShareService.deleteEndedShares)
    .mockResolvedValue({ deleted: 3 })
  jest.mocked(deleteOldAiReads).mockResolvedValue({ deleted: 5 })
  jest
    .mocked(swapIdeasService.deleteOldSwapIdeas)
    .mockResolvedValue({ deleted: 8 })
})

afterEach(() => {
  delete process.env.CRON_SECRET
})

describe('GET /api/cron/photos', () => {
  it('deletes the photos nothing uses, the share links that ended, the old AI read times and the swap ideas no longer reused, when Vercel Cron runs it', async () => {
    const response = await run(`Bearer ${SECRET}`)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      deleted: 2,
      shares: { deleted: 3 },
      aiReads: { deleted: 5 },
      swapIdeas: { deleted: 8 },
    })
    expect(recipeImageService.deleteUnusedPhotos).toHaveBeenCalled()
    expect(recipeShareService.deleteEndedShares).toHaveBeenCalled()
    expect(deleteOldAiReads).toHaveBeenCalled()
    expect(swapIdeasService.deleteOldSwapIdeas).toHaveBeenCalled()
  })

  it.each([
    ['without the secret', undefined],
    ['with the wrong secret', 'Bearer not-the-secret'],
    ['with the secret but not as a bearer token', SECRET],
  ])('turns away a run %s', async (_, authorization) => {
    const response = await run(authorization)

    expect(response.status).toBe(401)
    expect(recipeImageService.deleteUnusedPhotos).not.toHaveBeenCalled()
    expect(recipeShareService.deleteEndedShares).not.toHaveBeenCalled()
    expect(deleteOldAiReads).not.toHaveBeenCalled()
    expect(swapIdeasService.deleteOldSwapIdeas).not.toHaveBeenCalled()
  })

  it('turns away every run while no secret is set', async () => {
    delete process.env.CRON_SECRET

    const response = await run('Bearer undefined')

    expect(response.status).toBe(401)
    expect(recipeImageService.deleteUnusedPhotos).not.toHaveBeenCalled()
  })
})
