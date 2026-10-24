/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { DELETE } from './route'
import { householdService } from '@/server/household'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household', () => ({
  householdService: { removeMember: jest.fn() },
}))

const service = jest.mocked(householdService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const remove = (id: string, site = 'same-origin') =>
  DELETE(
    new NextRequest(`http://localhost/api/household/members/${id}`, {
      method: 'DELETE',
      headers: { 'sec-fetch-site': site },
    }),
    { params: Promise.resolve({ id }) },
  )

beforeEach(() => signIn(7))

describe('app/api/household/members/[id]', () => {
  describe('DELETE', () => {
    it('lets the person leave', async () => {
      service.removeMember.mockResolvedValue(undefined as never)

      const response = await remove('7')

      expect(response.status).toBe(204)
      expect(service.removeMember).toHaveBeenCalledWith(7, 7)
    })

    it('lets the owner remove another member', async () => {
      service.removeMember.mockResolvedValue(undefined as never)

      const response = await remove('8')

      expect(response.status).toBe(204)
      expect(service.removeMember).toHaveBeenCalledWith(7, 8)
    })

    it('says only the owner can remove others', async () => {
      const failure = {
        error: 'NOT_OWNER' as const,
        message: 'Only the household’s owner can remove people from it.',
      }
      service.removeMember.mockResolvedValue(failure)

      const response = await remove('8')

      expect(response.status).toBe(403)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it('says when they aren’t in the household', async () => {
      const failure = {
        error: 'NOT_FOUND' as const,
        message: 'That person isn’t in your household.',
      }
      service.removeMember.mockResolvedValue(failure)

      const response = await remove('9')

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it.each(['abc', '1.5', '0', String(2 ** 31)])(
      'turns away ids that aren’t ids (%s)',
      async id => {
        const response = await remove(id)

        expect(response.status).toBe(404)
        await expect(response.json()).resolves.toEqual({
          error: 'NOT_FOUND',
          message: 'That person isn’t in your household.',
        })
        expect(service.removeMember).not.toHaveBeenCalled()
      },
    )

    it('turns away a removal sent from elsewhere', async () => {
      const response = await remove('8', 'cross-site')

      expect(response.status).toBe(403)
      expect(service.removeMember).not.toHaveBeenCalled()
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await remove('7')

      expect(response.status).toBe(401)
      expect(service.removeMember).not.toHaveBeenCalled()
    })
  })
})
