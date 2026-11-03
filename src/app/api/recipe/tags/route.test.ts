/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { GET, PATCH } from './route'
import { recipeTagService } from '@/server/recipe'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/recipe', () => ({
  recipeTagService: { previewRelabel: jest.fn(), relabelRecipes: jest.fn() },
}))

const service = jest.mocked(recipeTagService)
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const COUNTS = { changed: 12, kept: 3 }

const preview = (query: string) =>
  GET(new NextRequest(`http://localhost/api/recipe/tags?${query}`), {})

// As the library sends it, from Feast Planner itself
const change = (body: unknown, site = 'same-origin') =>
  PATCH(
    new NextRequest('http://localhost/api/recipe/tags', {
      method: 'PATCH',
      body: JSON.stringify(body),
      headers: { 'sec-fetch-site': site },
    }),
    {},
  )

beforeEach(() => {
  signIn(7)
  service.previewRelabel.mockResolvedValue(COUNTS)
  service.relabelRecipes.mockResolvedValue(COUNTS)
})

describe('app/api/recipe/tags', () => {
  describe('GET', () => {
    it('says what changing the labels would do, with each label named once', async () => {
      const response = await preview(
        'from=main-dish&from=Main%20Dish&to=Dinner',
      )

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual(COUNTS)
      expect(service.previewRelabel).toHaveBeenCalledWith(7, {
        from: ['main-dish', 'main dish'],
        to: 'dinner',
      })
    })

    it('says what taking them off would do', async () => {
      await preview('from=quick')

      expect(service.previewRelabel).toHaveBeenCalledWith(7, {
        from: ['quick'],
      })
    })

    it('turns away no labels', async () => {
      const response = await preview('to=dinner')

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_LABELS',
        message: 'Pick the labels to change',
      })
      expect(service.previewRelabel).not.toHaveBeenCalled()
    })
  })

  describe('PATCH', () => {
    it('changes the labels and says how many recipes changed and kept theirs', async () => {
      const response = await change({ from: ['main-dish'], to: 'main dish' })

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual(COUNTS)
      expect(service.relabelRecipes).toHaveBeenCalledWith(7, {
        from: ['main-dish'],
        to: 'main dish',
      })
    })

    it('turns away a label changed to itself', async () => {
      const response = await change({ from: ['dinner'], to: 'dinner' })

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_LABELS',
        message: 'Change them to a label that isn’t one of them',
      })
      expect(service.relabelRecipes).not.toHaveBeenCalled()
    })

    it('turns away a change sent from another site', async () => {
      const response = await change({ from: ['quick'] }, 'cross-site')

      expect(response.status).toBe(403)
      await expect(response.json()).resolves.toMatchObject({
        error: 'CROSS_SITE',
      })
      expect(service.relabelRecipes).not.toHaveBeenCalled()
    })
  })

  it.each([
    ['preview', () => preview('from=quick')],
    ['change', () => change({ from: ['quick'] })],
  ])('needs someone signed in to %s', async (_, send) => {
    signIn()

    const response = await send()

    expect(response.status).toBe(401)
    expect(service.previewRelabel).not.toHaveBeenCalled()
    expect(service.relabelRecipes).not.toHaveBeenCalled()
  })
})
