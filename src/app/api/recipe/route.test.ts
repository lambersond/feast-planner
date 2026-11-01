/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { DELETE, GET, PUT } from './[id]/route'
import { POST as IMPORT_PAGE } from './import/page/route'
import { POST as IMPORT } from './import/route'
import { POST } from './route'
import { PAGE_LIMITS } from '@/constants'
import { recipeService } from '@/server/recipe'
import { importPageFor, importRecipeFor } from '@/server/recipe-import'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/recipe', () => ({
  recipeService: {
    createRecipe: jest.fn(),
    updateRecipe: jest.fn(),
    deleteRecipe: jest.fn(),
    getRecipe: jest.fn(),
    findSavedFromSource: jest.fn(),
  },
}))
jest.mock('@/server/recipe-import', () => ({
  importPageFor: jest.fn(),
  importRecipeFor: jest.fn(),
}))

const service = jest.mocked(recipeService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const recipe = {
  title: 'Soup',
  description: '',
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  prepTime: 0,
  cookTime: 0,
  totalTime: 0,
  servings: 0,
  tags: [],
  ingredients: [],
  steps: [],
  public: false,
}

function request(method: string, body?: unknown) {
  return new NextRequest('http://localhost/api/recipe', {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

const context = (id: string) => ({ params: Promise.resolve({ id }) })

describe('app/api/recipe', () => {
  it('requires a signed-in user to save', async () => {
    signIn()

    const response = await POST(request('POST', recipe), {})

    expect(response.status).toBe(401)
    expect(service.createRecipe).not.toHaveBeenCalled()
  })

  it('rejects an invalid recipe', async () => {
    signIn(1)

    const response = await POST(request('POST', { ...recipe, title: '' }), {})

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: 'INVALID_RECIPE',
    })
  })

  it('creates a recipe', async () => {
    signIn(1)
    service.createRecipe.mockResolvedValue({ ...recipe, id: 5, authorId: 1 })

    const response = await POST(request('POST', recipe), {})

    expect(response.status).toBe(201)
    // Left out, calories are 0
    expect(service.createRecipe).toHaveBeenCalledWith(1, {
      ...recipe,
      calories: 0,
    })
  })

  it('reports the public recipe limit as a conflict', async () => {
    signIn(1)
    service.createRecipe.mockResolvedValue({
      error: 'PUBLIC_LIMIT_REACHED',
      message: 'Too many',
    })

    const response = await POST(
      request('POST', { ...recipe, public: true }),
      {},
    )

    expect(response.status).toBe(409)
  })

  it('reads public recipes without signing in', async () => {
    signIn()
    service.getRecipe.mockResolvedValue({ ...recipe, id: 5, authorId: 1 })

    const response = await GET(request('GET'), context('5'))

    expect(response.status).toBe(200)
    expect(service.getRecipe).toHaveBeenCalledWith(5, undefined)
  })

  it('gives a member another member’s recipe, saying whose', async () => {
    signIn(1)
    service.getRecipe.mockResolvedValue({
      ...recipe,
      id: 5,
      authorId: 2,
      addedBy: 'Sam',
    })

    const response = await GET(request('GET'), context('5'))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      id: 5,
      authorId: 2,
      addedBy: 'Sam',
    })
    expect(service.getRecipe).toHaveBeenCalledWith(5, 1)
  })

  it('treats a recipe the person can’t see as not found', async () => {
    signIn(1)
    service.getRecipe.mockResolvedValue(undefined as never)

    const response = await GET(request('GET'), context('5'))

    expect(response.status).toBe(404)
  })

  it.each(['abc', '0', '1.5'])('treats the id %p as not found', async id => {
    signIn(1)

    const response = await GET(request('GET'), context(id))

    expect(response.status).toBe(404)
    expect(service.getRecipe).not.toHaveBeenCalled()
  })

  it('updates a recipe', async () => {
    signIn(1)
    service.updateRecipe.mockResolvedValue({ ...recipe, id: 5, authorId: 1 })

    const response = await PUT(request('PUT', recipe), context('5'))

    expect(response.status).toBe(200)
    expect(service.updateRecipe).toHaveBeenCalledWith(1, 5, {
      ...recipe,
      calories: 0,
    })
  })

  it.each([
    ['a recipe they can’t see as not found', 'NOT_FOUND', 404],
    ['one they can see but can’t change as forbidden', 'NOT_ALLOWED', 403],
    ['a recipe from a site made public as a conflict', 'STAYS_PRIVATE', 409],
  ] as const)('answers a change to %s', async (_, error, status) => {
    signIn(2)
    service.updateRecipe.mockResolvedValue({ error, message: 'Nope' })

    const response = await PUT(request('PUT', recipe), context('5'))

    expect(response.status).toBe(status)
    await expect(response.json()).resolves.toEqual({ error, message: 'Nope' })
  })

  it('deletes a recipe', async () => {
    signIn(1)
    service.deleteRecipe.mockImplementation(async () => {})

    const response = await DELETE(request('DELETE'), context('5'))

    expect(response.status).toBe(204)
    expect(service.deleteRecipe).toHaveBeenCalledWith(1, 5)
  })

  it.each([
    ['a recipe they can’t see as not found', 'NOT_FOUND', 404],
    ['another member’s recipe as forbidden', 'NOT_ALLOWED', 403],
  ] as const)('answers deleting %s', async (_, error, status) => {
    signIn(2)
    service.deleteRecipe.mockResolvedValue({ error, message: 'Nope' })

    const response = await DELETE(request('DELETE'), context('5'))

    expect(response.status).toBe(status)
  })

  describe('import', () => {
    it('requires a signed-in user', async () => {
      signIn()

      const response = await IMPORT(request('POST', { url: 'https://a.b' }), {})

      expect(response.status).toBe(401)
      expect(importRecipeFor).not.toHaveBeenCalled()
    })

    it('rejects a missing link', async () => {
      signIn(1)

      const response = await IMPORT(request('POST', {}), {})

      expect(response.status).toBe(400)
    })

    it('passes along import errors', async () => {
      signIn(1)
      jest.mocked(importRecipeFor).mockResolvedValue({
        ok: false,
        error: 'BLOCKED_ADDRESS',
        message: 'Private',
      })

      const response = await IMPORT(
        request('POST', { url: 'http://10.0.0.1/' }),
        {},
      )

      expect(response.status).toBe(422)
      await expect(response.json()).resolves.toEqual({
        error: 'BLOCKED_ADDRESS',
        message: 'Private',
      })
    })

    it('warns when the recipe was already saved', async () => {
      signIn(1)
      jest.mocked(importRecipeFor).mockResolvedValue({
        ok: true,
        found: true,
        warnings: [],
        recipe: { ...recipe, sourceUrl: 'https://soup.example.com/' },
      })
      service.findSavedFromSource.mockResolvedValue({ id: 3, title: 'Soup' })

      const response = await IMPORT(
        request('POST', { url: 'https://soup.example.com/' }),
        {},
      )

      await expect(response.json()).resolves.toMatchObject({
        found: true,
        warnings: [
          'You already saved this recipe as “Soup”. Saving it again adds a second copy.',
        ],
      })
      // Imported for this person, so AI reads count against their day
      expect(importRecipeFor).toHaveBeenCalledWith(
        1,
        'https://soup.example.com/',
      )
    })
  })

  describe('import a page sent from a browser', () => {
    const page = {
      url: 'https://soup.example.com/tomato',
      html: '<title>Tomato Soup</title>',
      text: 'Tomato Soup',
    }

    it('requires a signed-in user', async () => {
      signIn()

      const response = await IMPORT_PAGE(request('POST', page), {})

      expect(response.status).toBe(401)
      expect(importPageFor).not.toHaveBeenCalled()
    })

    it.each([
      ['an address that isn’t a web page', { ...page, url: 'file:///soup' }],
      ['a page without its markup', { url: page.url }],
      [
        'a page too big to read',
        { ...page, html: 'x'.repeat(PAGE_LIMITS.html + 1) },
      ],
    ])('rejects %s', async (_, body) => {
      signIn(1)

      const response = await IMPORT_PAGE(request('POST', body), {})

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toMatchObject({
        error: 'INVALID_PAGE',
      })
      expect(importPageFor).not.toHaveBeenCalled()
    })

    it('imports the page for the person, warning when it was saved', async () => {
      signIn(1)
      jest.mocked(importPageFor).mockResolvedValue({
        ok: true,
        found: true,
        warnings: ['Read by AI.'],
        recipe: { ...recipe, sourceUrl: page.url },
      })
      service.findSavedFromSource.mockResolvedValue({ id: 3, title: 'Soup' })

      const response = await IMPORT_PAGE(request('POST', page), {})

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual({
        recipe: { ...recipe, sourceUrl: page.url },
        found: true,
        warnings: [
          'You already saved this recipe as “Soup”. Saving it again adds a second copy.',
          'Read by AI.',
        ],
      })
      expect(importPageFor).toHaveBeenCalledWith(1, page)
      expect(service.findSavedFromSource).toHaveBeenCalledWith(1, page.url)
    })

    it('passes along import errors', async () => {
      signIn(1)
      jest.mocked(importPageFor).mockResolvedValue({
        ok: false,
        error: 'REFUSED',
        message: 'pinterest.com blocked the import (HTTP 403).',
      })

      const response = await IMPORT_PAGE(request('POST', page), {})

      expect(response.status).toBe(422)
      await expect(response.json()).resolves.toEqual({
        error: 'REFUSED',
        message: 'pinterest.com blocked the import (HTTP 403).',
      })
    })
  })
})
