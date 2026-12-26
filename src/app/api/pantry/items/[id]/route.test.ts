/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { DELETE } from './route'
import { planScopeFor } from '@/server/household/plan-scope'
import { pantryService } from '@/server/pantry'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household/plan-scope', () => ({ planScopeFor: jest.fn() }))
jest.mock('@/server/pantry', () => ({
  pantryService: { removeItem: jest.fn() },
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
})
