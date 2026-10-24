/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from './route'
import { type HouseholdFailure, householdService } from '@/server/household'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household', () => ({
  householdService: { acceptInvitation: jest.fn() },
}))

const service = jest.mocked(householdService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const HOUSEHOLD = {
  id: 40,
  name: '',
  displayName: 'Alex and Pat',
  members: [],
  invites: [],
  youOwn: false,
  full: false,
}

const accept = (id: string, site = 'same-origin') =>
  POST(
    new NextRequest(`http://localhost/api/invitations/${id}/accept`, {
      method: 'POST',
      headers: { 'sec-fetch-site': site },
    }),
    { params: Promise.resolve({ id }) },
  )

beforeEach(() => signIn(9))

describe('app/api/invitations/[id]/accept', () => {
  describe('POST', () => {
    it('joins the household and gives it', async () => {
      service.acceptInvitation.mockResolvedValue({ household: HOUSEHOLD })

      const response = await accept('70')

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual({ household: HOUSEHOLD })
      expect(service.acceptInvitation).toHaveBeenCalledWith(9, 70)
    })

    it.each<[HouseholdFailure, number]>([
      [
        {
          error: 'ALREADY_IN_HOUSEHOLD',
          message: 'Leave your household to join another.',
        },
        409,
      ],
      [
        {
          error: 'HOUSEHOLD_FULL',
          message: 'That household has 5 people already.',
        },
        422,
      ],
      [
        { error: 'NOT_FOUND', message: 'That invitation isn’t there anymore.' },
        404,
      ],
    ])('says why it was turned away (%p)', async (failure, status) => {
      service.acceptInvitation.mockResolvedValue(failure)

      const response = await accept('70')

      expect(response.status).toBe(status)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it.each(['abc', '0'])('turns away ids that aren’t ids (%s)', async id => {
      const response = await accept(id)

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'That invitation isn’t there anymore.',
      })
      expect(service.acceptInvitation).not.toHaveBeenCalled()
    })

    it('turns away an accept sent from elsewhere', async () => {
      const response = await accept('70', 'cross-site')

      expect(response.status).toBe(403)
      expect(service.acceptInvitation).not.toHaveBeenCalled()
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await accept('70')

      expect(response.status).toBe(401)
    })
  })
})
