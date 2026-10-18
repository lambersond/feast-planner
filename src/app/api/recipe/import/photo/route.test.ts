/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from './route'
import { PHOTO_LIMITS } from '@/constants'
import { recipeService } from '@/server/recipe'
import { importPhotosFor } from '@/server/recipe-import'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/recipe', () => ({
  recipeService: { findSavedFromSource: jest.fn() },
}))
jest.mock('@/server/recipe-import', () => ({ importPhotosFor: jest.fn() }))

// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const JPEG = { type: 'image/jpeg', data: '/9j/4AAQSkZJRg' }
const PNG = { type: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUg' }

function post(body: unknown) {
  return POST(
    new NextRequest('http://localhost/api/recipe/import/photo', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    {} as never,
  )
}

beforeEach(() => {
  signIn(7)
  jest
    .mocked(recipeService.findSavedFromSource)
    .mockImplementation(async () => {})
})

describe('POST /api/recipe/import/photo', () => {
  it('reads the photos for the person, into a draft to review', async () => {
    const recipe = { title: 'Scones', sourceUrl: '' }
    jest.mocked(importPhotosFor).mockResolvedValue({
      ok: true,
      recipe: recipe as never,
      warnings: ['Check it.'],
      found: true,
    })

    const response = await post({ photos: [JPEG, PNG] })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      recipe,
      warnings: ['Check it.'],
      found: true,
    })
    expect(importPhotosFor).toHaveBeenCalledWith(7, [JPEG, PNG])
  })

  it('says why a photo couldn’t be read', async () => {
    jest.mocked(importPhotosFor).mockResolvedValue({
      ok: false,
      error: 'NOT_A_RECIPE',
      message: 'No recipe here.',
    })

    const response = await post({ photos: [JPEG] })

    expect(response.status).toBe(422)
    await expect(response.json()).resolves.toEqual({
      error: 'NOT_A_RECIPE',
      message: 'No recipe here.',
    })
  })

  it('needs someone signed in', async () => {
    signIn()

    const response = await post({ photos: [JPEG] })

    expect(response.status).toBe(401)
    expect(importPhotosFor).not.toHaveBeenCalled()
  })

  it.each([
    ['no photos', { photos: [] }, 'Add a photo of the recipe.'],
    ['nothing at all', undefined, 'Add a photo of the recipe.'],
    [
      'too many photos',
      { photos: Array.from({ length: PHOTO_LIMITS.count + 1 }, () => JPEG) },
      `Use up to ${PHOTO_LIMITS.count} photos.`,
    ],
    [
      'a file that isn’t a photo',
      { photos: [{ type: 'image/gif', data: 'R0lGODlh' }] },
      'Only JPEG, PNG and WebP photos can be read.',
    ],
    [
      'a photo that isn’t what it says',
      { photos: [{ type: 'image/jpeg', data: 'iVBORw0KGgo' }] },
      'Only JPEG, PNG and WebP photos can be read.',
    ],
    [
      'data that isn’t base64',
      { photos: [{ type: 'image/jpeg', data: '/9j/<script>' }] },
      'Only JPEG, PNG and WebP photos can be read.',
    ],
    [
      'a photo too big to read',
      {
        photos: [
          {
            type: 'image/jpeg',
            data: `/9j/${'A'.repeat((PHOTO_LIMITS.bytes / 3) * 4)}`,
          },
        ],
      },
      'That photo is too big to read.',
    ],
    [
      'photos too big together',
      {
        photos: Array.from({ length: 3 }, () => ({
          type: 'image/jpeg',
          data: `/9j/${'A'.repeat(1_400_000)}`,
        })),
      },
      'Those photos are too big to read. Try fewer at a time.',
    ],
  ])('turns away %s', async (_, body, message) => {
    const response = await post(body)

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: 'INVALID_PHOTO',
      message,
    })
    expect(importPhotosFor).not.toHaveBeenCalled()
  })
})
