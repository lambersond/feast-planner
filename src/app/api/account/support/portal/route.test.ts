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

// As the Account page sends it, from Feast Planner itself
const open = (site = 'same-origin') =>
  POST(
    new NextRequest('http://localhost/api/account/support/portal', {
      method: 'POST',
      headers: { 'sec-fetch-site': site },
    }),
    {} as never,
  )

beforeEach(() => {
  signIn(7)
  service.openPortal.mockResolvedValue(PORTAL)
})

describe('app/api/account/support/portal', () => {
  describe('POST', () => {
    it('gives Stripe’s Customer Portal, coming back to Feast Planner', async () => {
      const response = await open()

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual(PORTAL)
      expect(service.openPortal).toHaveBeenCalledWith(7, 'http://localhost')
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
