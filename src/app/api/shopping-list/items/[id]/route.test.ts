/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { DELETE } from './route'
import { shoppingListService } from '@/server/shopping-list'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/shopping-list', () => ({
  shoppingListService: { removeItem: jest.fn() },
}))

const service = jest.mocked(shoppingListService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const remove = (id: string) =>
  DELETE(
    new NextRequest(`http://localhost/api/shopping-list/items/${id}`, {
      method: 'DELETE',
    }),
    { params: Promise.resolve({ id }) },
  )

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
      expect(service.removeItem).toHaveBeenCalledWith(1, 4)
    })

    // Someone else's, one the plan needs, or one gone already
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
