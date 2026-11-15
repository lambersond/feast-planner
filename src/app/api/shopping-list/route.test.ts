/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { PATCH } from './items/[id]/route'
import { GET, POST } from './route'
import { planScopeFor } from '@/server/household/plan-scope'
import { shoppingListService } from '@/server/shopping-list'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household/plan-scope', () => ({ planScopeFor: jest.fn() }))
jest.mock('@/server/shopping-list', () => ({
  shoppingListService: {
    getShoppingList: jest.fn(),
    makeShoppingList: jest.fn(),
    checkItem: jest.fn(),
  },
}))

const service = jest.mocked(shoppingListService)
const scopeFor = jest.mocked(planScopeFor)

// The lists someone gets: their household's, or their own
const HOME = { name: 'household', userId: 1, householdId: 40 } as const
const ME = { name: 'me', userId: 1 } as const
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

beforeEach(() => {
  scopeFor.mockResolvedValue(HOME)
})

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
      scope: 'household',
    })
    // Asking for no list in particular gets the household's
    expect(scopeFor).toHaveBeenCalledWith(1, undefined)
    expect(service.getShoppingList).toHaveBeenCalledWith(HOME, '2026-10-12')
  })

  it.each([['household'], ['me']])(
    'gets the list the browser asks for (%s)',
    async scope => {
      signIn(1)
      service.getShoppingList.mockResolvedValue({ planned: 0, changed: false })

      await GET(request('GET', `?from=2026-10-12&scope=${scope}`), {})

      expect(scopeFor).toHaveBeenCalledWith(1, scope)
    },
  )

  it('says it’s the person’s own list when they asked for a household they’re not in', async () => {
    signIn(1)
    scopeFor.mockResolvedValue(ME)
    service.getShoppingList.mockResolvedValue({ planned: 0, changed: false })

    const response = await GET(
      request('GET', '?from=2026-10-12&scope=household'),
      {},
    )

    await expect(response.json()).resolves.toEqual({
      planned: 0,
      changed: false,
      scope: 'me',
    })
    expect(service.getShoppingList).toHaveBeenCalledWith(ME, '2026-10-12')
  })

  it.each([
    ['GET', () => GET(request('GET', '?from=2026-10-12&scope=x'), {})],
    [
      'POST',
      () => POST(request('POST', '', { from: '2026-10-12', scope: 'all' }), {}),
    ],
    [
      'PATCH',
      () =>
        PATCH(
          request('PATCH', '/items/4', { checked: true, scope: 'theirs' }),
          context('4'),
        ),
    ],
  ])('%s turns away a list that isn’t one', async (_, send) => {
    signIn(1)

    const response = await send()

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: 'INVALID_SCOPE',
    })
    expect(service.getShoppingList).not.toHaveBeenCalled()
    expect(service.makeShoppingList).not.toHaveBeenCalled()
    expect(service.checkItem).not.toHaveBeenCalled()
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
    await expect(response.json()).resolves.toEqual({
      list: LIST,
      scope: 'household',
    })
    expect(scopeFor).toHaveBeenCalledWith(1, undefined)
    expect(service.makeShoppingList).toHaveBeenCalledWith(HOME, '2026-10-12')
  })

  it('makes the list the body names', async () => {
    signIn(1)
    scopeFor.mockResolvedValue(ME)
    service.makeShoppingList.mockResolvedValue(LIST)

    const response = await POST(
      request('POST', '', { from: '2026-10-12', scope: 'me' }),
      {},
    )

    await expect(response.json()).resolves.toEqual({ list: LIST, scope: 'me' })
    expect(scopeFor).toHaveBeenCalledWith(1, 'me')
    expect(service.makeShoppingList).toHaveBeenCalledWith(ME, '2026-10-12')
  })

  it('makes the list of a plan with nothing planned any more, as nothing from it', async () => {
    signIn(1)
    scopeFor.mockResolvedValue(ME)
    const emptied = { ...LIST, lastDay: LIST.firstDay, meals: 0 }
    service.makeShoppingList.mockResolvedValue(emptied)

    const response = await POST(
      request('POST', '', { from: '2026-10-12', scope: 'me' }),
      {},
    )

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({
      list: emptied,
      scope: 'me',
    })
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
      expect(scopeFor).toHaveBeenCalledWith(1, undefined)
      expect(service.checkItem).toHaveBeenCalledWith(
        HOME,
        4,
        true,
        '2026-10-16',
      )
    })

    it('checks an item off on the list the body names', async () => {
      signIn(1)
      scopeFor.mockResolvedValue(ME)
      service.checkItem.mockResolvedValue(true)

      await PATCH(
        request('PATCH', '/items/4', { checked: true, scope: 'me' }),
        context('4'),
      )

      expect(scopeFor).toHaveBeenCalledWith(1, 'me')
      expect(service.checkItem).toHaveBeenCalledWith(ME, 4, true, undefined)
    })

    it('checks an item off for a page opened before checks said the day', async () => {
      signIn(1)
      service.checkItem.mockResolvedValue(true)

      const response = await PATCH(
        request('PATCH', '/items/4', { checked: false }),
        context('4'),
      )

      expect(response.status).toBe(204)
      expect(service.checkItem).toHaveBeenCalledWith(HOME, 4, false, undefined)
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
      // Another person's or household's, or gone
      ['an item not on the list', '4', false],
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
