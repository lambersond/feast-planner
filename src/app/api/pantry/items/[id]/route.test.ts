/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { DELETE, PATCH } from './route'
import { planScopeFor } from '@/server/household/plan-scope'
import { pantryService } from '@/server/pantry'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household/plan-scope', () => ({ planScopeFor: jest.fn() }))
jest.mock('@/server/pantry', () => ({
  pantryService: {
    removeItem: jest.fn(),
    setAlways: jest.fn(),
    setDates: jest.fn(),
  },
}))

const service = jest.mocked(pantryService)
const scopeFor = jest.mocked(planScopeFor)

// The pantry someone in a household uses: the household's
const HOME = { name: 'household', userId: 1, householdId: 40 } as const
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

// As the pantry page and the list send it, from Feast Planner itself
const remove = (id: string, site = 'same-origin') =>
  DELETE(
    new NextRequest(`http://localhost/api/pantry/items/${id}`, {
      method: 'DELETE',
      headers: { 'sec-fetch-site': site },
    }),
    { params: Promise.resolve({ id }) },
  )

const patch = (id: string, body: unknown, site = 'same-origin') =>
  PATCH(
    new NextRequest(`http://localhost/api/pantry/items/${id}`, {
      method: 'PATCH',
      body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: { 'sec-fetch-site': site },
    }),
    { params: Promise.resolve({ id }) },
  )

beforeEach(() => {
  signIn(1)
  scopeFor.mockResolvedValue(HOME)
})

describe('app/api/pantry/items/[id]', () => {
  describe('DELETE', () => {
    it('requires a signed-in user', async () => {
      signIn()

      const response = await remove('4')

      expect(response.status).toBe(401)
      expect(service.removeItem).not.toHaveBeenCalled()
    })

    it('takes something out of the pantry the person uses', async () => {
      service.removeItem.mockResolvedValue(true)

      const response = await remove('4')

      expect(response.status).toBe(204)
      expect(scopeFor).toHaveBeenCalledWith(1)
      expect(service.removeItem).toHaveBeenCalledWith(HOME, 4)
    })

    it('says when it isn’t in the pantry', async () => {
      service.removeItem.mockResolvedValue(false)

      const response = await remove('4')

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'That isn’t in your pantry anymore.',
      })
    })

    it('finds nothing for an id that isn’t one', async () => {
      const response = await remove('rice')

      expect(response.status).toBe(404)
      expect(service.removeItem).not.toHaveBeenCalled()
    })

    it('turns away a request from another site', async () => {
      const response = await remove('4', 'cross-site')

      expect(response.status).toBe(403)
      await expect(response.json()).resolves.toMatchObject({
        error: 'CROSS_SITE',
      })
      expect(service.removeItem).not.toHaveBeenCalled()
    })
  })

  describe('PATCH', () => {
    it('requires a signed-in user', async () => {
      signIn()

      const response = await patch('4', { always: true })

      expect(response.status).toBe(401)
      expect(service.setAlways).not.toHaveBeenCalled()
    })

    it.each([true, false])(
      'marks something in the pantry the person uses always here: %s',
      async always => {
        service.setAlways.mockResolvedValue(true)

        const response = await patch('4', { always })

        expect(response.status).toBe(204)
        expect(scopeFor).toHaveBeenCalledWith(1)
        expect(service.setAlways).toHaveBeenCalledWith(HOME, 4, always)
      },
    )

    it.each([
      [
        'with an expiry date',
        { storedOn: '2026-12-20', expiresOn: '2027-01-03' },
      ],
      ['with none', { storedOn: '2026-12-20' }],
    ])(
      'sets the dates of something in the pantry the person uses, %s',
      async (_case, dates) => {
        service.setDates.mockResolvedValue(true)

        const response = await patch('4', dates)

        expect(response.status).toBe(204)
        expect(service.setDates).toHaveBeenCalledWith(HOME, 4, dates)
        expect(service.setAlways).not.toHaveBeenCalled()
      },
    )

    it('turns away dates stored on a day no browser has yet', async () => {
      const response = await patch('4', { storedOn: '2099-01-01' })

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toMatchObject({
        error: 'INVALID_DATE',
      })
      expect(service.setDates).not.toHaveBeenCalled()
    })

    it.each([
      ['always here', { always: true }, 'setAlways'],
      ['dates', { storedOn: '2026-12-20' }, 'setDates'],
    ] as const)(
      'says when it isn’t in the pantry, for %s',
      async (_case, body, change) => {
        service[change].mockResolvedValue(false)

        const response = await patch('4', body)

        expect(response.status).toBe(404)
        await expect(response.json()).resolves.toEqual({
          error: 'NOT_FOUND',
          message: 'That isn’t in your pantry anymore.',
        })
      },
    )

    it('finds nothing for an id that isn’t one', async () => {
      const response = await patch('rice', { always: true })

      expect(response.status).toBe(404)
      expect(service.setAlways).not.toHaveBeenCalled()
    })

    it.each([
      ['without saying', {}],
      ['with something else', { always: 'yes' }],
      ['that isn’t JSON', 'always'],
    ])('turns away a change %s', async (_case, body) => {
      const response = await patch('4', body)

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_ITEM',
        message:
          'Say whether it’s always here, or give its dates as YYYY-MM-DD.',
      })
      expect(service.setAlways).not.toHaveBeenCalled()
      expect(service.setDates).not.toHaveBeenCalled()
    })

    it('turns away a change from another site', async () => {
      const response = await patch('4', { always: true }, 'cross-site')

      expect(response.status).toBe(403)
      await expect(response.json()).resolves.toMatchObject({
        error: 'CROSS_SITE',
      })
      expect(service.setAlways).not.toHaveBeenCalled()
    })
  })
})
