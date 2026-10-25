/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { DELETE } from './route'
import { planScopeFor } from '@/server/household/plan-scope'
import { shoppingListService } from '@/server/shopping-list'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household/plan-scope', () => ({ planScopeFor: jest.fn() }))
jest.mock('@/server/shopping-list', () => ({
  shoppingListService: { removeItem: jest.fn() },
}))

const service = jest.mocked(shoppingListService)
const scopeFor = jest.mocked(planScopeFor)

// The lists someone gets: their household's, or their own
const HOME = { name: 'household', userId: 1, householdId: 40 } as const
const ME = { name: 'me', userId: 1 } as const
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const remove = (id: string, body?: unknown) =>
  DELETE(
    new NextRequest(`http://localhost/api/shopping-list/items/${id}`, {
      method: 'DELETE',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  )

beforeEach(() => {
  scopeFor.mockResolvedValue(HOME)
})

describe('app/api/shopping-list/items/[id]', () => {
  describe('DELETE', () => {
    it('requires a signed-in user', async () => {
      signIn()

      const response = await remove('4')

      expect(response.status).toBe(401)
      expect(service.removeItem).not.toHaveBeenCalled()
    })

    it('takes something the user added off the list', async () => {
      signIn(1)
      service.removeItem.mockResolvedValue(true)

      const response = await remove('4')

      expect(response.status).toBe(204)
      // A request without a body asks for no list in particular
      expect(scopeFor).toHaveBeenCalledWith(1, undefined)
      expect(service.removeItem).toHaveBeenCalledWith(HOME, 4)
    })

    it('takes it off the list the body names', async () => {
      signIn(1)
      scopeFor.mockResolvedValue(ME)
      service.removeItem.mockResolvedValue(true)

      const response = await remove('4', { scope: 'me' })

      expect(response.status).toBe(204)
      expect(scopeFor).toHaveBeenCalledWith(1, 'me')
      expect(service.removeItem).toHaveBeenCalledWith(ME, 4)
    })

    it('turns away a list that isn’t one', async () => {
      signIn(1)

      const response = await remove('4', { scope: 'ours' })

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toMatchObject({
        error: 'INVALID_SCOPE',
      })
      expect(service.removeItem).not.toHaveBeenCalled()
    })

    // Someone else's or another household's, one the plan needs, or one
    // gone already
    it('says when it isn’t theirs to remove', async () => {
      signIn(1)
      service.removeItem.mockResolvedValue(false)

      const response = await remove('4')

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toEqual({
        error: 'NOT_FOUND',
        message:
          'That isn’t on your shopping list anymore. Refresh the page to see the list.',
      })
    })

    it.each([['abc'], ['1.5'], ['0'], [String(2 ** 31)]])(
      'turns away ids that aren’t ids (%s)',
      async id => {
        signIn(1)

        const response = await remove(id)

        expect(response.status).toBe(404)
        await expect(response.json()).resolves.toMatchObject({
          error: 'NOT_FOUND',
        })
        expect(service.removeItem).not.toHaveBeenCalled()
      },
    )
  })
})
