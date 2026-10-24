/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from './route'
import { householdService } from '@/server/household'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household', () => ({
  householdService: { declineInvitation: jest.fn() },
}))

const service = jest.mocked(householdService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const decline = (id: string, site = 'same-origin') =>
  POST(
    new NextRequest(`http://localhost/api/invitations/${id}/decline`, {
      method: 'POST',
      headers: { 'sec-fetch-site': site },
    }),
    { params: Promise.resolve({ id }) },
  )

beforeEach(() => signIn(9))

describe('app/api/invitations/[id]/decline', () => {
  describe('POST', () => {
    it('declines the invitation', async () => {
      service.declineInvitation.mockResolvedValue(undefined as never)

      const response = await decline('70')

      expect(response.status).toBe(204)
      expect(service.declineInvitation).toHaveBeenCalledWith(9, 70)
    })

    it('says when it isn’t there', async () => {
      const failure = {
        error: 'NOT_FOUND' as const,
        message: 'That invitation isn’t there anymore.',
      }
      service.declineInvitation.mockResolvedValue(failure)

      const response = await decline('70')

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it.each(['abc', '0'])('turns away ids that aren’t ids (%s)', async id => {
      const response = await decline(id)

      expect(response.status).toBe(404)
      expect(service.declineInvitation).not.toHaveBeenCalled()
    })

    it('turns away a decline sent from elsewhere', async () => {
      const response = await decline('70', 'cross-site')

      expect(response.status).toBe(403)
      expect(service.declineInvitation).not.toHaveBeenCalled()
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await decline('70')

      expect(response.status).toBe(401)
    })
  })
})
