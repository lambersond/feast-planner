/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { GET, POST } from './route'
import { recipeTagService } from '@/server/recipe'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/recipe', () => ({
  recipeTagService: { previewAddLabels: jest.fn(), addLabels: jest.fn() },
}))

const service = jest.mocked(recipeTagService)
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const COUNTS = { changed: 5, unchanged: 2, full: 1, noRoom: 0, kept: 1 }

const preview = (query: string) =>
  GET(new NextRequest(`http://localhost/api/recipe/tags/add?${query}`), {})

// As the library sends it, from Feast Planner itself
const add = (body: unknown, site = 'same-origin') =>
  POST(
    new NextRequest('http://localhost/api/recipe/tags/add', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'sec-fetch-site': site },
    }),
    {},
  )

beforeEach(() => {
  signIn(7)
  service.previewAddLabels.mockResolvedValue(COUNTS)
  service.addLabels.mockResolvedValue(COUNTS)
})

describe('app/api/recipe/tags/add', () => {
  describe('GET', () => {
    it('says what adding the labels would do, with each recipe and label named once', async () => {
      const response = await preview(
        'id=3&id=1&id=3&add=Quick&add=weeknight&add=quick%20',
      )

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual(COUNTS)
      expect(service.previewAddLabels).toHaveBeenCalledWith(7, {
        recipeIds: [3, 1],
        add: ['quick', 'weeknight'],
      })
    })

    it.each([
      ['no recipes', 'add=quick', 'Pick the recipes to add labels to'],
      ['a recipe that isn’t one', 'id=soup&add=quick', expect.any(String)],
      ['no labels', 'id=1', 'Enter the labels to add'],
    ])('turns away %s', async (_, query, message) => {
      const response = await preview(query)

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_LABELS',
        message,
      })
      expect(service.previewAddLabels).not.toHaveBeenCalled()
    })
  })

  describe('POST', () => {
    it('adds the labels and says how many recipes changed, had them, were full and were kept', async () => {
      const response = await add({ recipeIds: [1, 2], add: ['quick'] })

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual(COUNTS)
      expect(service.addLabels).toHaveBeenCalledWith(7, {
        recipeIds: [1, 2],
        add: ['quick'],
      })
    })

    it.each([
      [
        'more than 500 recipes',
        {
          recipeIds: Array.from({ length: 501 }, (_, index) => index + 1),
          add: ['quick'],
        },
        'Pick up to 500 recipes at once',
      ],
      [
        'more than 20 labels',
        {
          recipeIds: [1],
          add: Array.from({ length: 21 }, (_, index) => `label ${index}`),
        },
        'Add up to 20 labels at once',
      ],
      [
        'a label too long to keep',
        { recipeIds: [1], add: ['x'.repeat(41)] },
        'A label is 1 to 40 characters',
      ],
      [
        'a recipe past any the database can keep',
        { recipeIds: [2_147_483_648], add: ['quick'] },
        expect.any(String),
      ],
    ])('turns away %s', async (_, body, message) => {
      const response = await add(body)

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_LABELS',
        message,
      })
      expect(service.addLabels).not.toHaveBeenCalled()
    })

    it('turns away labels added from another site', async () => {
      const response = await add(
        { recipeIds: [1], add: ['quick'] },
        'cross-site',
      )

      expect(response.status).toBe(403)
      await expect(response.json()).resolves.toMatchObject({
        error: 'CROSS_SITE',
      })
      expect(service.addLabels).not.toHaveBeenCalled()
    })
  })

  it.each([
    ['preview', () => preview('id=1&add=quick')],
    ['add', () => add({ recipeIds: [1], add: ['quick'] })],
  ])('needs someone signed in to %s', async (_, send) => {
    signIn()

    const response = await send()

    expect(response.status).toBe(401)
    expect(service.previewAddLabels).not.toHaveBeenCalled()
    expect(service.addLabels).not.toHaveBeenCalled()
  })
})
