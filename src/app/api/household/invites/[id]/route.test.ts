/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { DELETE } from './route'
import { householdService } from '@/server/household'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household', () => ({
  householdService: { cancelInvite: jest.fn() },
}))

const service = jest.mocked(householdService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const cancel = (id: string, site = 'same-origin') =>
  DELETE(
    new NextRequest(`http://localhost/api/household/invites/${id}`, {
      method: 'DELETE',
      headers: { 'sec-fetch-site': site },
    }),
    { params: Promise.resolve({ id }) },
  )

beforeEach(() => signIn(7))

describe('app/api/household/invites/[id]', () => {
  describe('DELETE', () => {
    it('cancels the invitation', async () => {
      service.cancelInvite.mockResolvedValue(undefined as never)

      const response = await cancel('70')

      expect(response.status).toBe(204)
      expect(service.cancelInvite).toHaveBeenCalledWith(7, 70)
    })

    it('says only its sender or the owner can cancel it', async () => {
      const failure = {
        error: 'NOT_ALLOWED' as const,
        message:
          'Only the owner, or whoever sent it, can cancel an invitation.',
      }
      service.cancelInvite.mockResolvedValue(failure)

      const response = await cancel('70')

      expect(response.status).toBe(403)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it('says when it isn’t the household’s, or is gone', async () => {
      const failure = {
        error: 'NOT_FOUND' as const,
        message: 'That invitation isn’t there anymore.',
      }
      service.cancelInvite.mockResolvedValue(failure)

      const response = await cancel('70')

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it.each(['abc', '0', String(2 ** 31)])(
      'turns away ids that aren’t ids (%s)',
      async id => {
        const response = await cancel(id)

        expect(response.status).toBe(404)
        await expect(response.json()).resolves.toEqual({
          error: 'NOT_FOUND',
          message: 'That invitation isn’t there anymore.',
        })
        expect(service.cancelInvite).not.toHaveBeenCalled()
      },
    )

    it('turns away a cancel sent from elsewhere', async () => {
      const response = await cancel('70', 'same-site')

      expect(response.status).toBe(403)
      expect(service.cancelInvite).not.toHaveBeenCalled()
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await cancel('70')

      expect(response.status).toBe(401)
    })
  })
})
