/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { DELETE, POST } from './route'
import { recipeShareService, type ShareFailure } from '@/server/recipe-share'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/recipe-share', () => ({
  recipeShareService: { shareRecipe: jest.fn(), stopSharing: jest.fn() },
}))

const service = jest.mocked(recipeShareService)
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const LINK = {
  path: `/share/${'a'.repeat(43)}`,
  expiresAt: '2026-12-01T12:00:00.000Z',
}

const send = (
  handler: typeof POST,
  method: 'POST' | 'DELETE',
  id = '1',
  site = 'same-origin',
) =>
  handler(
    new NextRequest(`http://localhost/api/recipe/${id}/share`, {
      method,
      headers: { 'sec-fetch-site': site },
    }),
    { params: Promise.resolve({ id }) },
  )

beforeEach(() => signIn(7))

describe('app/api/recipe/[id]/share', () => {
  describe('POST', () => {
    it('gives the person’s link to the recipe', async () => {
      service.shareRecipe.mockResolvedValue(LINK)

      const response = await send(POST, 'POST')

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual(LINK)
      expect(service.shareRecipe).toHaveBeenCalledWith(7, 1)
    })

    it.each<[ShareFailure['error'], number]>([
      ['NOT_FOUND', 404],
      ['NOT_ALLOWED', 403],
      ['SHARE_LIMIT', 429],
    ])('answers %s with %i', async (error, status) => {
      service.shareRecipe.mockResolvedValue({ error, message: 'No.' })

      const response = await send(POST, 'POST')

      expect(response.status).toBe(status)
      await expect(response.json()).resolves.toEqual({ error, message: 'No.' })
    })

    it('treats an id that isn’t one as a recipe not found', async () => {
      const response = await send(POST, 'POST', 'soup')

      expect(response.status).toBe(404)
      expect(service.shareRecipe).not.toHaveBeenCalled()
    })
  })

  it('stops the person’s link to the recipe', async () => {
    const response = await send(DELETE, 'DELETE')

    expect(response.status).toBe(204)
    expect(service.stopSharing).toHaveBeenCalledWith(7, 1)
  })

  it.each([
    ['makes', POST, 'POST'],
    ['stops', DELETE, 'DELETE'],
  ] as const)(
    '%s no link for a request from another site',
    async (_, handler, method) => {
      const response = await send(handler, method, '1', 'cross-site')

      expect(response.status).toBe(403)
      await expect(response.json()).resolves.toMatchObject({
        error: 'CROSS_SITE',
      })
      expect(service.shareRecipe).not.toHaveBeenCalled()
      expect(service.stopSharing).not.toHaveBeenCalled()
    },
  )

  it('asks someone signed out to sign in', async () => {
    signIn()

    const response = await send(POST, 'POST')

    expect(response.status).toBe(401)
    expect(service.shareRecipe).not.toHaveBeenCalled()
  })
})
