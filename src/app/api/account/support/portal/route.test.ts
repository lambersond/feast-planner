/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from './route'
import { supportService } from '@/server/support'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/support', () => ({
  supportService: { openPortal: jest.fn() },
}))

const service = jest.mocked(supportService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const PORTAL = { url: 'https://billing.stripe.com/p/session/test_fake' }

// As a page sends it, from Feast Planner itself, saying where to come back
// to, unless `body` says otherwise
const open = (site = 'same-origin', body = '{"returnTo":"support"}') =>
  POST(
    new NextRequest('http://localhost/api/account/support/portal', {
      method: 'POST',
      headers: { 'sec-fetch-site': site },
      body,
    }),
    {} as never,
  )

beforeEach(() => {
  signIn(7)
  service.openPortal.mockResolvedValue(PORTAL)
})

describe('app/api/account/support/portal', () => {
  describe('POST', () => {
    it('gives Stripe’s Customer Portal, coming back to the page it was opened from', async () => {
      const response = await open()

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual(PORTAL)
      expect(service.openPortal).toHaveBeenCalledWith(
        7,
        'http://localhost',
        'support',
      )
    })

    // As an old app sends it, from the account page before the support page
    it.each([
      ['saying nothing of where', '{}'],
      ['with nothing in it', ''],
    ])('comes back to the account page from a request %s', async (_, body) => {
      const response = await open('same-origin', body)

      expect(response.status).toBe(200)
      expect(service.openPortal).toHaveBeenCalledWith(
        7,
        'http://localhost',
        'account',
      )
    })

    it('turns away a page it can’t come back to', async () => {
      const response = await open('same-origin', '{"returnTo":"elsewhere"}')

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_RETURN',
        message: 'Say which page to come back to.',
      })
      expect(service.openPortal).not.toHaveBeenCalled()
    })

    it('says there’s nothing to manage for someone who doesn’t support Feast Planner', async () => {
      const failure = {
        error: 'NOT_SUPPORTING' as const,
        message: 'There’s nothing to manage until you support Feast Planner.',
      }
      service.openPortal.mockResolvedValue(failure)

      const response = await open()

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it('turns away an opening from another site', async () => {
      const response = await open('cross-site')

      expect(response.status).toBe(403)
      await expect(response.json()).resolves.toMatchObject({
        error: 'CROSS_SITE',
      })
      expect(service.openPortal).not.toHaveBeenCalled()
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await open()

      expect(response.status).toBe(401)
      expect(service.openPortal).not.toHaveBeenCalled()
    })
  })
})
