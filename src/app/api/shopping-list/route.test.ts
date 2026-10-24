/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { PATCH } from './items/[id]/route'
import { GET, POST } from './route'
import { shoppingListService } from '@/server/shopping-list'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/shopping-list', () => ({
  shoppingListService: {
    getShoppingList: jest.fn(),
    makeShoppingList: jest.fn(),
    checkItem: jest.fn(),
  },
}))

const service = jest.mocked(shoppingListService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

function request(method: string, path = '', body?: unknown) {
  return new NextRequest(`http://localhost/api/shopping-list${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

const context = (id: string) => ({ params: Promise.resolve({ id }) })

const LIST = {
  firstDay: '2026-10-12',
  lastDay: '2026-10-14',
  meals: 2,
  items: [],
}

describe('app/api/shopping-list', () => {
  it('requires a signed-in user', async () => {
    signIn()

    const responses = await Promise.all([
      GET(request('GET', '?from=2026-10-12'), {}),
      POST(request('POST', '', { from: '2026-10-12' }), {}),
      PATCH(request('PATCH', '/items/4', { checked: true }), context('4')),
    ])

    expect(responses.map(response => response.status)).toEqual([401, 401, 401])
    expect(service.getShoppingList).not.toHaveBeenCalled()
    expect(service.makeShoppingList).not.toHaveBeenCalled()
    expect(service.checkItem).not.toHaveBeenCalled()
  })

  it('gets the list as of the browser’s day', async () => {
    signIn(1)
    service.getShoppingList.mockResolvedValue({
      list: LIST,
      planned: 2,
      changed: false,
    })

    const response = await GET(request('GET', '?from=2026-10-12'), {})

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      list: LIST,
      planned: 2,
      changed: false,
    })
    expect(service.getShoppingList).toHaveBeenCalledWith(1, '2026-10-12')
  })

  it.each([
    ['GET', () => GET(request('GET', '?from=tomorrow'), {})],
    ['POST', () => POST(request('POST', '', { from: '12/10/2026' }), {})],
  ])('%s asks for the day as YYYY-MM-DD', async (_, send) => {
    signIn(1)

    const response = await send()

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: 'INVALID_DATE',
    })
  })

  it('makes the list', async () => {
    signIn(1)
    service.makeShoppingList.mockResolvedValue(LIST)

    const response = await POST(request('POST', '', { from: '2026-10-12' }), {})

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({ list: LIST })
    expect(service.makeShoppingList).toHaveBeenCalledWith(1, '2026-10-12')
  })

  it('says when there’s nothing planned to shop for', async () => {
    signIn(1)
    service.makeShoppingList.mockResolvedValue(undefined as never)

    const response = await POST(request('POST', '', { from: '2026-10-12' }), {})

    expect(response.status).toBe(422)
    await expect(response.json()).resolves.toMatchObject({
      error: 'NOTHING_PLANNED',
    })
  })

  describe('items', () => {
    it('checks an item off in the shop from the browser’s day', async () => {
      signIn(1)
      service.checkItem.mockResolvedValue(true)

      const response = await PATCH(
        request('PATCH', '/items/4', { checked: true, from: '2026-10-16' }),
        context('4'),
      )

      expect(response.status).toBe(204)
      expect(service.checkItem).toHaveBeenCalledWith(1, 4, true, '2026-10-16')
    })

    it('checks an item off for a page opened before checks said the day', async () => {
      signIn(1)
      service.checkItem.mockResolvedValue(true)

      const response = await PATCH(
        request('PATCH', '/items/4', { checked: false }),
        context('4'),
      )

      expect(response.status).toBe(204)
      expect(service.checkItem).toHaveBeenCalledWith(1, 4, false, undefined)
    })

    it.each([
      ['whether it’s checked', { checked: 'yes' }],
      ['the day as YYYY-MM-DD', { checked: true, from: '16/10/2026' }],
    ])('asks for %s', async (_, body) => {
      signIn(1)

      const response = await PATCH(
        request('PATCH', '/items/4', body),
        context('4'),
      )

      expect(response.status).toBe(400)
      expect(service.checkItem).not.toHaveBeenCalled()
    })

    it.each([
      ['an id that isn’t one', 'abc', false],
      ['an item not on their list', '4', false],
    ])('turns away %s', async (_, id, found) => {
      signIn(1)
      service.checkItem.mockResolvedValue(found)

      const response = await PATCH(
        request('PATCH', `/items/${id}`, { checked: true }),
        context(id),
      )

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toMatchObject({
        error: 'NOT_FOUND',
      })
    })
  })
})
