/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { PATCH, POST } from './route'
import { planScopeFor } from '@/server/household/plan-scope'
import { pantryService } from '@/server/pantry'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household/plan-scope', () => ({ planScopeFor: jest.fn() }))
jest.mock('@/server/pantry', () => ({
  pantryService: { addItems: jest.fn(), stillHave: jest.fn() },
}))

const service = jest.mocked(pantryService)
const scopeFor = jest.mocked(planScopeFor)

// The pantry someone out of a household uses: their own
const ME = { name: 'me', userId: 1 } as const
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

// As the pantry page sends it, from Feast Planner itself
const request = (method: string, body: unknown, site = 'same-origin') =>
  new NextRequest('http://localhost/api/pantry/items', {
    method,
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'sec-fetch-site': site },
  })

const post = (body: unknown, site?: string) =>
  POST(request('POST', body, site), {})

const patch = (body: unknown, site?: string) =>
  PATCH(request('PATCH', body, site), {})

beforeEach(() => {
  signIn(1)
  scopeFor.mockResolvedValue(ME)
})

afterEach(() => {
  jest.useRealTimers()
})

describe('app/api/pantry/items', () => {
  describe('POST', () => {
    it('requires a signed-in user', async () => {
      signIn()

      const response = await post({ names: ['Rice'], seenOn: '2026-12-26' })

      expect(response.status).toBe(401)
      expect(service.addItems).not.toHaveBeenCalled()
    })

    it('adds to the pantry the person uses, saying what it added and what was there', async () => {
      const added = {
        items: [
          { id: 1, name: 'Olive oil', key: 'olive oil', seenOn: '2026-12-26' },
          { id: 2, name: 'Rice', key: 'rice', seenOn: '2026-12-26' },
        ],
        added: ['Rice'],
        already: ['Olive oil'],
        scope: 'me' as const,
      }
      service.addItems.mockResolvedValue(added)

      const response = await post({
        names: [' rice ', 'Extra virgin olive oil'],
        seenOn: '2026-12-26',
      })

      expect(response.status).toBe(201)
      await expect(response.json()).resolves.toEqual(added)
      expect(scopeFor).toHaveBeenCalledWith(1)
      expect(service.addItems).toHaveBeenCalledWith(
        ME,
        ['rice', 'Extra virgin olive oil'],
        '2026-12-26',
        {},
      )
    })

    it('puts back something as it was, always here and with its dates, as Undo does', async () => {
      service.addItems.mockResolvedValue({
        items: [],
        added: ['Salt'],
        already: [],
        scope: 'me',
      })
      const putBack = {
        always: true,
        storedOn: '2026-11-20',
        expiresOn: '2027-06-01',
      }

      await post({ names: ['Salt'], seenOn: '2026-12-01', ...putBack })

      expect(service.addItems).toHaveBeenCalledWith(
        ME,
        ['Salt'],
        '2026-12-01',
        putBack,
      )
    })

    it('says when the pantry hasn’t room for them', async () => {
      const full = {
        error: 'PANTRY_FULL' as const,
        message:
          'Your pantry has room for 10 more. Add fewer, or take some out.',
        room: 10,
      }
      service.addItems.mockResolvedValue(full)

      const response = await post({ names: ['Rice'], seenOn: '2026-12-26' })

      expect(response.status).toBe(422)
      await expect(response.json()).resolves.toEqual(full)
    })

    it.each([
      ['without the day', { names: ['Rice'] }],
      ['with nothing to add', { names: [], seenOn: '2026-12-26' }],
      ['with a blank name', { names: ['  '], seenOn: '2026-12-26' }],
      [
        'with a name too long',
        { names: ['a'.repeat(81)], seenOn: '2026-12-26' },
      ],
      [
        'with more than 50 at once',
        {
          names: Array.from({ length: 51 }, () => 'Rice'),
          seenOn: '2026-12-26',
        },
      ],
      [
        'with an expiry date past 2099',
        { names: ['Rice'], seenOn: '2026-12-26', expiresOn: '2100-01-01' },
      ],
      ['that isn’t JSON', 'Rice, cumin'],
    ])('turns away an add %s', async (_case, body) => {
      const response = await post(body)

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_ITEMS',
        message: 'Write what to add, up to 80 characters each.',
      })
      expect(service.addItems).not.toHaveBeenCalled()
    })

    // As from a device whose clock is wrong, which would keep meals from
    // flagging it until then
    it('turns away an add seen on a day no browser has yet', async () => {
      const response = await post({ names: ['Rice'], seenOn: '2099-01-01' })

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_DATE',
        message: 'Check your device’s date, then try again.',
      })
      expect(service.addItems).not.toHaveBeenCalled()
    })

    // Late on December 26 in UTC, when a browser's today is at most December
    // 27, and Still have can keep the 28th. An add stores what's new on the
    // day it's seen, so Undo can put back a day stored on as late, and no
    // later.
    it.each([
      ['2026-12-28', 201],
      ['2026-12-29', 400],
    ])('takes Undo’s day stored on of %s with %i', async (storedOn, status) => {
      jest.useFakeTimers({
        now: new Date('2026-12-26T23:00:00Z'),
        doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
      })
      service.addItems.mockResolvedValue({
        items: [],
        added: ['Milk'],
        already: [],
        scope: 'me',
      })

      const response = await post({
        names: ['Milk'],
        seenOn: '2026-12-28',
        storedOn,
      })

      expect(response.status).toBe(status)
    })

    it('turns away an add sent from another site', async () => {
      const response = await post(
        { names: ['Rice'], seenOn: '2026-12-26' },
        'cross-site',
      )

      expect(response.status).toBe(403)
      await expect(response.json()).resolves.toMatchObject({
        error: 'CROSS_SITE',
      })
      expect(service.addItems).not.toHaveBeenCalled()
    })
  })

  describe('PATCH', () => {
    it('requires a signed-in user', async () => {
      signIn()

      const response = await patch({ ids: [1], today: '2026-12-26' })

      expect(response.status).toBe(401)
      expect(service.stillHave).not.toHaveBeenCalled()
    })

    it('marks things in the pantry the person uses seen on the browser’s day', async () => {
      service.stillHave.mockResolvedValue(2)

      const response = await patch({ ids: [1, 2], today: '2026-12-26' })

      expect(response.status).toBe(204)
      expect(scopeFor).toHaveBeenCalledWith(1)
      expect(service.stillHave).toHaveBeenCalledWith(ME, [1, 2], '2026-12-26')
    })

    it('says when none of them are in the pantry', async () => {
      service.stillHave.mockResolvedValue(0)

      const response = await patch({ ids: [1], today: '2026-12-26' })

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'Those aren’t in your pantry anymore.',
      })
    })

    it.each([
      ['without the day', { ids: [1] }],
      ['with no things', { ids: [], today: '2026-12-26' }],
      ['with an id that isn’t one', { ids: ['rice'], today: '2026-12-26' }],
      ['that isn’t JSON', 'Rice'],
    ])('turns away a Still have %s', async (_case, body) => {
      const response = await patch(body)

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_ITEMS',
        message:
          'Say which things you still have, and give today’s date as YYYY-MM-DD.',
      })
      expect(service.stillHave).not.toHaveBeenCalled()
    })

    it('turns away a Still have on a day no browser has yet', async () => {
      const response = await patch({ ids: [1], today: '2099-01-01' })

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toMatchObject({
        error: 'INVALID_DATE',
      })
      expect(service.stillHave).not.toHaveBeenCalled()
    })

    it('turns away a Still have sent from another site', async () => {
      const response = await patch(
        { ids: [1], today: '2026-12-26' },
        'cross-site',
      )

      expect(response.status).toBe(403)
      await expect(response.json()).resolves.toMatchObject({
        error: 'CROSS_SITE',
      })
      expect(service.stillHave).not.toHaveBeenCalled()
    })
  })
})
