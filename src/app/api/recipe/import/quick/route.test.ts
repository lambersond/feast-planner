/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from './route'
import { quickAdd } from '@/server/recipe-draft'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/recipe-draft', () => ({ quickAdd: jest.fn() }))

// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const PAGE = {
  url: 'https://soup.example.com/tomato',
  html: '<title>Tomato Soup</title>',
  text: 'Tomato Soup',
}

const post = (body: unknown) =>
  POST(
    new NextRequest('http://localhost/api/recipe/import/quick', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    {} as never,
  )

beforeEach(() => signIn(7))

describe('POST /api/recipe/import/quick', () => {
  it.each([
    [
      'added',
      { status: 'added', recipe: { id: 41, title: 'Tomato Soup' } },
      201,
    ],
    [
      'already saved',
      { status: 'saved', recipe: { id: 3, title: 'Tomato Soup' } },
      200,
    ],
    [
      'kept as a draft',
      {
        status: 'draft',
        draft: { id: 9, title: 'Tomato Soup' },
        problems: ['No steps found'],
      },
      201,
    ],
  ])('says when the recipe was %s', async (_, result, status) => {
    jest.mocked(quickAdd).mockResolvedValue(result as never)

    const response = await post(PAGE)

    expect(response.status).toBe(status)
    await expect(response.json()).resolves.toEqual(result)
    expect(quickAdd).toHaveBeenCalledWith(7, PAGE)
  })

  it('says when there’s no recipe on the page', async () => {
    jest.mocked(quickAdd).mockResolvedValue({
      status: 'none',
      message: 'No recipe found on this page.',
    })

    const response = await post(PAGE)

    expect(response.status).toBe(422)
    await expect(response.json()).resolves.toEqual({
      error: 'NOT_A_RECIPE',
      message: 'No recipe found on this page.',
    })
  })

  it('passes on why a page couldn’t be read', async () => {
    jest.mocked(quickAdd).mockResolvedValue({
      status: 'failed',
      error: 'REFUSED',
      message: 'Turned away.',
    })

    const response = await post(PAGE)

    expect(response.status).toBe(422)
    await expect(response.json()).resolves.toEqual({
      error: 'REFUSED',
      message: 'Turned away.',
    })
  })

  it('needs someone signed in', async () => {
    signIn()

    const response = await post(PAGE)

    expect(response.status).toBe(401)
    expect(quickAdd).not.toHaveBeenCalled()
  })

  it('turns away what isn’t a web page', async () => {
    const response = await post({ ...PAGE, url: 'chrome://settings' })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: 'INVALID_PAGE',
      message: 'Only web pages can be imported.',
    })
  })
})
