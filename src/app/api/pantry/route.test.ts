/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { GET } from './route'
import { planScopeFor } from '@/server/household/plan-scope'
import { pantryService } from '@/server/pantry'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household/plan-scope', () => ({ planScopeFor: jest.fn() }))
jest.mock('@/server/pantry', () => ({
  pantryService: { getPantry: jest.fn() },
}))

const service = jest.mocked(pantryService)
const scopeFor = jest.mocked(planScopeFor)

// The pantry someone in a household uses: the household's
const HOME = { name: 'household', userId: 1, householdId: 40 } as const
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const get = (query = '') =>
  GET(new NextRequest(`http://localhost/api/pantry${query}`), {})

beforeEach(() => {
  signIn(1)
  scopeFor.mockResolvedValue(HOME)
})

describe('app/api/pantry', () => {
  describe('GET', () => {
    it('requires a signed-in user', async () => {
      signIn()

      const response = await get('?today=2026-12-26')

      expect(response.status).toBe(401)
      expect(service.getPantry).not.toHaveBeenCalled()
    })

    it('gives the pantry the person uses, with its scope and what meals used', async () => {
      const pantry = {
        items: [
          {
            id: 3,
            name: 'Eggs',
            key: 'egg',
            seenOn: '2026-12-20',
            always: false,
            usedIn: [{ title: 'Shakshuka', day: '2026-12-22' }],
          },
        ],
        scope: 'household' as const,
      }
      service.getPantry.mockResolvedValue(pantry)

      const response = await get('?today=2026-12-26')

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual(pantry)
      // A kitchen has one pantry, so there's no scope to ask for
      expect(scopeFor).toHaveBeenCalledWith(1)
      // With the browser's day, which tells what meals have used since
      expect(service.getPantry).toHaveBeenCalledWith(HOME, '2026-12-26')
    })

    it.each([
      ['without the browser’s day', ''],
      ['with a day that isn’t one', '?today=2026-13-40'],
      // As from a device whose clock is wrong
      ['with a day no browser has yet', '?today=2099-01-01'],
    ])('turns away a request %s', async (_case, query) => {
      const response = await get(query)

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toMatchObject({
        error: 'INVALID_DATE',
      })
      expect(service.getPantry).not.toHaveBeenCalled()
    })
  })
})
