/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from './route'
import { shoppingListService } from '@/server/shopping-list'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/shopping-list', () => ({
  shoppingListService: { addItems: jest.fn() },
}))

const service = jest.mocked(shoppingListService)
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
      name: 'Milk',
      amount: '',
      recipes: [],
      checked: false,
      uses: { meals: [], dishes: [] },
      custom: true,
    },
  ],
}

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
    await expect(response.json()).resolves.toEqual({ list: LIST })
    expect(service.addItems).toHaveBeenCalledWith(1, '2026-10-12', [
      'Milk',
      'Eggs',
    ])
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
