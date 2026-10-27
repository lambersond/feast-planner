/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { PATCH } from './route'
import { POST as SEEN } from './seen/route'
import { planNoticeService } from '@/server/plan-notice'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/plan-notice', () => ({
  planNoticeService: { markSeen: jest.fn(), setPlanNotices: jest.fn() },
}))

const service = jest.mocked(planNoticeService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const AT = '2026-10-26T12:00:00.000Z'

// As the bell and the household page send it, from Feast Planner itself
function request(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  return new NextRequest(`http://localhost/api/household/notices${path}`, {
    method,
    ...(body !== undefined && { body: JSON.stringify(body) }),
    headers: { 'sec-fetch-site': 'same-origin', ...headers },
  })
}

const seen = (body?: unknown, headers?: Record<string, string>) =>
  SEEN(request('POST', '/seen', body, headers), {} as never)

const setSwitch = (body?: unknown, headers?: Record<string, string>) =>
  PATCH(request('PATCH', '', body, headers), {} as never)

beforeEach(() => signIn(7))

describe('app/api/household/notices', () => {
  describe('POST seen', () => {
    it('marks the person’s notices seen, as they were when read', async () => {
      const response = await seen({ ids: [80, 81], at: AT })

      expect(response.status).toBe(204)
      expect(service.markSeen).toHaveBeenCalledWith(7, [80, 81], new Date(AT))
    })

    it.each([
      ['no body', undefined],
      ['no ids', { ids: [], at: AT }],
      [
        'more than 30',
        { ids: Array.from({ length: 31 }, (_, i) => i + 1), at: AT },
      ],
      ['an id that isn’t one', { ids: ['80'], at: AT }],
      ['an id too big to store', { ids: [2 ** 31], at: AT }],
      ['no time', { ids: [80] }],
      ['a time that isn’t one', { ids: [80], at: 'yesterday' }],
    ])('turns away %s', async (_, body) => {
      const response = await seen(body)

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_NOTICES',
        message: 'Say which notifications were seen, and when they were read.',
      })
      expect(service.markSeen).not.toHaveBeenCalled()
    })

    it.each(['cross-site', 'same-site', 'none'])(
      'turns away notices marked from elsewhere (%s)',
      async site => {
        const response = await seen(
          { ids: [80], at: AT },
          { 'sec-fetch-site': site },
        )

        expect(response.status).toBe(403)
        await expect(response.json()).resolves.toMatchObject({
          error: 'CROSS_SITE',
        })
        expect(service.markSeen).not.toHaveBeenCalled()
      },
    )

    it('needs someone signed in', async () => {
      signIn()

      const response = await seen({ ids: [80], at: AT })

      expect(response.status).toBe(401)
      expect(service.markSeen).not.toHaveBeenCalled()
    })
  })

  describe('PATCH', () => {
    it.each([[true], [false]])(
      'turns being told when someone plans meals on or off (%p)',
      async planNotices => {
        const response = await setSwitch({ planNotices })

        expect(response.status).toBe(204)
        expect(service.setPlanNotices).toHaveBeenCalledWith(7, planNotices)
      },
    )

    it.each([
      [undefined],
      [{}],
      [{ planNotices: 'off' }],
      [{ planNotices: 0 }],
    ])('turns away a setting it can’t take (%p)', async body => {
      const response = await setSwitch(body)

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_SETTING',
        message: 'Say whether to be told when someone plans meals.',
      })
      expect(service.setPlanNotices).not.toHaveBeenCalled()
    })

    it('turns away a change from elsewhere', async () => {
      const response = await setSwitch(
        { planNotices: false },
        { 'sec-fetch-site': 'cross-site' },
      )

      expect(response.status).toBe(403)
      expect(service.setPlanNotices).not.toHaveBeenCalled()
    })

    it('takes a change from a browser too old to say where it was sent from', async () => {
      const response = await PATCH(
        new NextRequest('http://localhost/api/household/notices', {
          method: 'PATCH',
          body: JSON.stringify({ planNotices: false }),
        }),
        {} as never,
      )

      expect(response.status).toBe(204)
    })

    it('needs someone signed in', async () => {
      signIn()

      const response = await setSwitch({ planNotices: false })

      expect(response.status).toBe(401)
      expect(service.setPlanNotices).not.toHaveBeenCalled()
    })
  })
})
