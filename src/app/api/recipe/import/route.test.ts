/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from './route'
import { recipeService } from '@/server/recipe'
import { importRecipeFor } from '@/server/recipe-import'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/recipe', () => ({
  recipeService: { findSavedFromSource: jest.fn() },
}))
jest.mock('@/server/recipe-import', () => ({ importRecipeFor: jest.fn() }))

const post = (body: unknown) =>
  POST(
    new NextRequest('http://localhost/api/recipe/import', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    {} as never,
  )

beforeEach(() => {
  jest.mocked(getToken).mockResolvedValue({ id: 7 } as never)
  jest
    .mocked(recipeService.findSavedFromSource)
    .mockImplementation(async () => {})
})

describe('POST /api/recipe/import', () => {
  it('says when a browser may still get a page that couldn’t be read', async () => {
    jest.mocked(importRecipeFor).mockResolvedValue({
      ok: false,
      error: 'TIMEOUT',
      message:
        'www.kroger.com took too long to respond. Try again in a moment.',
      browserMayReach: true,
    })

    const response = await post({ url: 'https://www.kroger.com/r/soup' })

    expect(response.status).toBe(422)
    await expect(response.json()).resolves.toEqual({
      error: 'TIMEOUT',
      message:
        'www.kroger.com took too long to respond. Try again in a moment.',
      browserMayReach: true,
    })
    expect(importRecipeFor).toHaveBeenCalledWith(
      7,
      'https://www.kroger.com/r/soup',
    )
  })

  it('says when a browser can’t get it either', async () => {
    jest.mocked(importRecipeFor).mockResolvedValue({
      ok: false,
      error: 'HTTP_ERROR',
      message: "That page wasn't found on soup.example.com (HTTP 404).",
      browserMayReach: false,
    })

    const response = await post({ url: 'https://soup.example.com/gone' })

    expect(response.status).toBe(422)
    await expect(response.json()).resolves.toEqual({
      error: 'HTTP_ERROR',
      message: "That page wasn't found on soup.example.com (HTTP 404).",
      browserMayReach: false,
    })
  })
})
