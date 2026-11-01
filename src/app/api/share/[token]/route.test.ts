/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { DELETE, POST } from './route'
import { recipeShareService } from '@/server/recipe-share'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/recipe-share', () => ({
  recipeShareService: {
    addCopy: jest.fn(),
    stopLink: jest.fn(),
    SHARE_GONE: {
      error: 'SHARE_GONE',
      message: 'This link has expired or was turned off.',
    },
  },
}))

const service = jest.mocked(recipeShareService)
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const TOKEN = 'Ab-_'.repeat(10) + 'xyz'

const add = (token = TOKEN, site = 'same-origin') =>
  POST(
    new NextRequest(`http://localhost/api/share/${token}`, {
      method: 'POST',
      headers: { 'sec-fetch-site': site },
    }),
    { params: Promise.resolve({ token }) },
  )

const stop = (site = 'same-origin') =>
  DELETE(
    new NextRequest(`http://localhost/api/share/${TOKEN}`, {
      method: 'DELETE',
      headers: { 'sec-fetch-site': site },
    }),
    { params: Promise.resolve({ token: TOKEN }) },
  )

beforeEach(() => signIn(8))

describe('app/api/share/[token]', () => {
  it('adds a copy to the person’s recipes and gives its id', async () => {
    service.addCopy.mockResolvedValue({ id: 55, added: true })

    const response = await add()

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({ id: 55 })
    expect(service.addCopy).toHaveBeenCalledWith(8, TOKEN)
  })

  it('gives the copy added before, as nothing new', async () => {
    service.addCopy.mockResolvedValue({ id: 54, added: false })

    const response = await add()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ id: 54 })
  })

  it.each([
    ['too short', 'abc'],
    ['with other characters', `${'a'.repeat(42)}!`],
  ])(
    'answers a token %s as a link that’s gone, without looking',
    async (_, token) => {
      const response = await add(token)

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toEqual({
        error: 'SHARE_GONE',
        message: 'This link has expired or was turned off.',
      })
      expect(service.addCopy).not.toHaveBeenCalled()
    },
  )

  it.each([
    ['SHARE_GONE', 404],
    ['OWN_SHARE', 403],
  ] as const)('answers %s with %i', async (error, status) => {
    service.addCopy.mockResolvedValue({ error, message: 'No.' })

    const response = await add()

    expect(response.status).toBe(status)
  })

  it('adds nothing for a request from another site', async () => {
    const response = await add(TOKEN, 'cross-site')

    expect(response.status).toBe(403)
    expect(service.addCopy).not.toHaveBeenCalled()
  })

  it('asks someone signed out to sign in', async () => {
    signIn()

    const response = await add()

    expect(response.status).toBe(401)
    expect(service.addCopy).not.toHaveBeenCalled()
  })

  describe('DELETE', () => {
    it('stops the link for the person, if they made it', async () => {
      const response = await stop()

      expect(response.ok).toBe(true)
      expect(service.stopLink).toHaveBeenCalledWith(8, TOKEN)
    })

    it('stops nothing for a request from another site', async () => {
      const response = await stop('cross-site')

      expect(response.status).toBe(403)
      expect(service.stopLink).not.toHaveBeenCalled()
    })
  })
})
