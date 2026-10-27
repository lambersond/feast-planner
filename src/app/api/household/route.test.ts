/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { GET, PATCH, POST } from './route'
import { householdService } from '@/server/household'
import { householdState } from '@/utils/household-fixtures'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household', () => ({
  householdService: {
    getState: jest.fn(),
    createHousehold: jest.fn(),
    renameHousehold: jest.fn(),
  },
}))

const service = jest.mocked(householdService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const HOUSEHOLD = {
  id: 40,
  name: 'Home',
  displayName: 'Home',
  members: [],
  invites: [],
  youOwn: true,
  full: false,
}

// As the household page sends it, from Feast Planner itself
function request(
  method: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  return new NextRequest('http://localhost/api/household', {
    method,
    ...(body !== undefined && { body: JSON.stringify(body) }),
    headers: { 'sec-fetch-site': 'same-origin', ...headers },
  })
}

beforeEach(() => signIn(7))

describe('app/api/household', () => {
  describe('GET', () => {
    it('gives the person’s household, the invitations to them and their notices', async () => {
      const state = householdState({ household: HOUSEHOLD })
      service.getState.mockResolvedValue(state)

      const response = await GET(request('GET'), {} as never)

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual(state)
      expect(service.getState).toHaveBeenCalledWith(7)
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await GET(request('GET'), {} as never)

      expect(response.status).toBe(401)
      expect(service.getState).not.toHaveBeenCalled()
    })
  })

  describe('POST', () => {
    it('makes a household with the name given', async () => {
      service.createHousehold.mockResolvedValue({ household: HOUSEHOLD })

      const response = await POST(
        request('POST', { name: '  Home ' }),
        {} as never,
      )

      expect(response.status).toBe(201)
      await expect(response.json()).resolves.toEqual({ household: HOUSEHOLD })
      expect(service.createHousehold).toHaveBeenCalledWith(7, 'Home')
    })

    it.each([[{}], [undefined]])(
      'makes one without a name (%p)',
      async body => {
        service.createHousehold.mockResolvedValue({ household: HOUSEHOLD })

        const response = await POST(request('POST', body), {} as never)

        expect(response.status).toBe(201)
        expect(service.createHousehold).toHaveBeenCalledWith(7, undefined)
      },
    )

    it('turns away a name that’s too long', async () => {
      const response = await POST(
        request('POST', { name: 'x'.repeat(51) }),
        {} as never,
      )

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_NAME',
        message: 'A household’s name can be up to 50 characters.',
      })
      expect(service.createHousehold).not.toHaveBeenCalled()
    })

    it('says when the person is in a household already', async () => {
      const failure = {
        error: 'ALREADY_IN_HOUSEHOLD' as const,
        message: 'You’re in a household already. Leave it to make another.',
      }
      service.createHousehold.mockResolvedValue(failure)

      const response = await POST(request('POST', {}), {} as never)

      expect(response.status).toBe(409)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it.each(['cross-site', 'same-site', 'none'])(
      'turns away a household made from elsewhere (%s)',
      async site => {
        const response = await POST(
          request('POST', {}, { 'sec-fetch-site': site }),
          {} as never,
        )

        expect(response.status).toBe(403)
        await expect(response.json()).resolves.toEqual({
          error: 'CROSS_SITE',
          message: 'That can only be done from Feast Planner.',
        })
        expect(service.createHousehold).not.toHaveBeenCalled()
      },
    )

    it('takes a request from a browser too old to say where it was sent from', async () => {
      service.createHousehold.mockResolvedValue({ household: HOUSEHOLD })

      const response = await POST(
        new NextRequest('http://localhost/api/household', {
          method: 'POST',
          body: '{}',
        }),
        {} as never,
      )

      expect(response.status).toBe(201)
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await POST(request('POST', {}), {} as never)

      expect(response.status).toBe(401)
    })
  })

  describe('PATCH', () => {
    it('renames the household', async () => {
      service.renameHousehold.mockResolvedValue({ household: HOUSEHOLD })

      const response = await PATCH(
        request('PATCH', { name: 'Home' }),
        {} as never,
      )

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual({ household: HOUSEHOLD })
      expect(service.renameHousehold).toHaveBeenCalledWith(7, 'Home')
    })

    it('clears the name', async () => {
      service.renameHousehold.mockResolvedValue({ household: HOUSEHOLD })

      await PATCH(request('PATCH', { name: ' '.repeat(3) }), {} as never)

      expect(service.renameHousehold).toHaveBeenCalledWith(7, '')
    })

    it.each([[{}], [{ name: 'x'.repeat(51) }], [{ name: 5 }]])(
      'turns away a name it can’t take (%p)',
      async body => {
        const response = await PATCH(request('PATCH', body), {} as never)

        expect(response.status).toBe(400)
        await expect(response.json()).resolves.toMatchObject({
          error: 'INVALID_NAME',
        })
        expect(service.renameHousehold).not.toHaveBeenCalled()
      },
    )

    it('says when the person isn’t in a household', async () => {
      const failure = {
        error: 'NO_HOUSEHOLD' as const,
        message: 'You’re not in a household.',
      }
      service.renameHousehold.mockResolvedValue(failure)

      const response = await PATCH(
        request('PATCH', { name: 'Home' }),
        {} as never,
      )

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it('turns away a rename from elsewhere', async () => {
      const response = await PATCH(
        request('PATCH', { name: 'Home' }, { 'sec-fetch-site': 'cross-site' }),
        {} as never,
      )

      expect(response.status).toBe(403)
      expect(service.renameHousehold).not.toHaveBeenCalled()
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await PATCH(
        request('PATCH', { name: 'Home' }),
        {} as never,
      )

      expect(response.status).toBe(401)
    })
  })
})
