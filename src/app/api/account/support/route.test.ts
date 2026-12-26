/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { GET } from './route'
import { supportService } from '@/server/support'
import type { SupportState } from '@/schemas/types'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/support', () => ({
  supportService: { supportState: jest.fn() },
}))

const service = jest.mocked(supportService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const read = () =>
  GET(new NextRequest('http://localhost/api/account/support'), {} as never)

beforeEach(() => signIn(7))

describe('app/api/account/support', () => {
  describe('GET', () => {
    it('gives whether, and at what tier, the person supports Feast Planner', async () => {
      const state: SupportState = {
        available: true,
        tier: 'delicious',
        canManage: true,
      }
      service.supportState.mockResolvedValue(state)

      const response = await read()

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual(state)
      expect(service.supportState).toHaveBeenCalledWith(7)
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await read()

      expect(response.status).toBe(401)
      expect(service.supportState).not.toHaveBeenCalled()
    })
  })
})
