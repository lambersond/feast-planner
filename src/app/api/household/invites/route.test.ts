/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from './route'
import { type HouseholdFailure, householdService } from '@/server/household'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household', () => ({
  householdService: { invite: jest.fn() },
}))

const service = jest.mocked(householdService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const HOUSEHOLD = {
  id: 40,
  name: '',
  displayName: 'Alex',
  members: [],
  invites: [],
  youOwn: true,
  full: false,
}

const send = (body: unknown, site = 'same-origin') =>
  POST(
    new NextRequest('http://localhost/api/household/invites', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'sec-fetch-site': site },
    }),
    {} as never,
  )

beforeEach(() => signIn(7))

describe('app/api/household/invites', () => {
  describe('POST', () => {
    it('invites the address, in lower case, and gives the household', async () => {
      service.invite.mockResolvedValue({ household: HOUSEHOLD })

      const response = await send({ email: ' Pat@Example.com ' })

      expect(response.status).toBe(201)
      await expect(response.json()).resolves.toEqual({ household: HOUSEHOLD })
      expect(service.invite).toHaveBeenCalledWith(7, 'pat@example.com')
    })

    it.each([[{}], [{ email: '' }], [{ email: 'not an address' }]])(
      'asks for an email address (%p)',
      async body => {
        const response = await send(body)

        expect(response.status).toBe(400)
        await expect(response.json()).resolves.toEqual({
          error: 'INVALID_EMAIL',
          message: 'Enter an email address.',
        })
        expect(service.invite).not.toHaveBeenCalled()
      },
    )

    it.each<[HouseholdFailure, number]>([
      [{ error: 'SELF_INVITE', message: 'That’s your own address.' }, 400],
      [
        {
          error: 'ALREADY_MEMBER',
          message: 'They’re already in your household.',
        },
        409,
      ],
      [
        {
          error: 'HOUSEHOLD_FULL',
          message:
            'A household can have up to 5 people, counting invitations waiting for an answer.',
        },
        422,
      ],
      [
        {
          error: 'INVITE_LIMIT',
          message:
            'Your household can send up to 20 invitations a day. Try again tomorrow.',
        },
        429,
      ],
      [{ error: 'NO_HOUSEHOLD', message: 'You’re not in a household.' }, 404],
    ])('says why it was turned away (%p)', async (failure, status) => {
      service.invite.mockResolvedValue(failure)

      const response = await send({ email: 'pat@example.com' })

      expect(response.status).toBe(status)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it('turns away an invitation sent from elsewhere', async () => {
      const response = await send({ email: 'pat@example.com' }, 'cross-site')

      expect(response.status).toBe(403)
      expect(service.invite).not.toHaveBeenCalled()
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await send({ email: 'pat@example.com' })

      expect(response.status).toBe(401)
      expect(service.invite).not.toHaveBeenCalled()
    })
  })
})
