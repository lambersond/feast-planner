/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from './route'
import { planScopeFor } from '@/server/household/plan-scope'
import { shoppingListService } from '@/server/shopping-list'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household/plan-scope', () => ({ planScopeFor: jest.fn() }))
jest.mock('@/server/shopping-list', () => ({
  shoppingListService: { addItems: jest.fn() },
}))

const service = jest.mocked(shoppingListService)
const scopeFor = jest.mocked(planScopeFor)

// The lists someone gets: their household's, or their own
const HOME = { name: 'household', userId: 1, householdId: 40 } as const
const ME = { name: 'me', userId: 1 } as const
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const add = (body: unknown) =>
  POST(
    new NextRequest('http://localhost/api/shopping-list/items', {
      method: 'POST',
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    {},
  )

const LIST = {
  firstDay: '2026-10-12',
  lastDay: '2026-10-12',
  meals: 0,
  items: [
    {
      id: 1,
      key: 'milk',
      name: 'Milk',
      amount: '',
      recipes: [],
      checked: false,
      uses: { meals: [], dishes: [] },
      custom: true,
    },
  ],
}

beforeEach(() => {
  scopeFor.mockResolvedValue(HOME)
})

describe('app/api/shopping-list/items', () => {
  it('requires a signed-in user', async () => {
    signIn()

    const response = await add({ from: '2026-10-12', names: ['Milk'] })

    expect(response.status).toBe(401)
    expect(service.addItems).not.toHaveBeenCalled()
  })

  it('adds things to the list, and gives the list', async () => {
    signIn(1)
    service.addItems.mockResolvedValue(LIST)

    const response = await add({ from: '2026-10-12', names: ['Milk', 'Eggs'] })

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({
      list: LIST,
      scope: 'household',
    })
    // Asking for no list in particular gets the household's
    expect(scopeFor).toHaveBeenCalledWith(1, undefined)
    expect(service.addItems).toHaveBeenCalledWith(HOME, '2026-10-12', [
      'Milk',
      'Eggs',
    ])
  })

  it('adds them to the list the body names', async () => {
    signIn(1)
    scopeFor.mockResolvedValue(ME)
    service.addItems.mockResolvedValue(LIST)

    const response = await add({
      from: '2026-10-12',
      names: ['Milk'],
      scope: 'me',
    })

    await expect(response.json()).resolves.toEqual({ list: LIST, scope: 'me' })
    expect(scopeFor).toHaveBeenCalledWith(1, 'me')
    expect(service.addItems).toHaveBeenCalledWith(ME, '2026-10-12', ['Milk'])
  })

  it('turns away a list that isn’t one', async () => {
    signIn(1)

    const response = await add({
      from: '2026-10-12',
      names: ['Milk'],
      scope: 'everyone',
    })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: 'INVALID_SCOPE',
    })
    expect(service.addItems).not.toHaveBeenCalled()
  })

  it.each([
    ['nothing to add', { from: '2026-10-12', names: [] }],
    ['a blank name', { from: '2026-10-12', names: ['Milk', '  '] }],
    ['a name too long', { from: '2026-10-12', names: ['a'.repeat(81)] }],
    [
      'too many at once',
      {
        from: '2026-10-12',
        names: Array.from({ length: 21 }, (_, index) => `Thing ${index}`),
      },
    ],
    ['names that aren’t text', { from: '2026-10-12', names: [3] }],
    ['no day', { names: ['Milk'] }],
    ['a day not as YYYY-MM-DD', { from: '12/10/2026', names: ['Milk'] }],
    ['a body that isn’t JSON', 'Milk, eggs'],
  ])('turns away %s', async (_, body) => {
    signIn(1)

    const response = await add(body)

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: 'INVALID_ITEMS',
      message: 'Write what to add, up to 80 characters each.',
    })
    expect(service.addItems).not.toHaveBeenCalled()
  })

  it('takes as many as it allows, as long as it allows', async () => {
    signIn(1)
    service.addItems.mockResolvedValue(LIST)
    const names = Array.from({ length: 20 }, () => 'a'.repeat(80))

    const response = await add({ from: '2026-10-12', names })

    expect(response.status).toBe(201)
  })

  it('says when the list has as many things added as it keeps', async () => {
    signIn(1)
    const failure = {
      error: 'TOO_MANY_ITEMS' as const,
      message:
        'Your list can keep up to 100 things you’ve added. Remove some to add more.',
    }
    service.addItems.mockResolvedValue(failure)

    const response = await add({ from: '2026-10-12', names: ['Milk'] })

    expect(response.status).toBe(422)
    await expect(response.json()).resolves.toEqual(failure)
  })
})
