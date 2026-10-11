/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { DELETE } from './[id]/route'
import { GET as HISTORY } from './history/route'
import { GET, PATCH, POST } from './route'
import { mealPlanService } from '@/server/meal-plan'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/meal-plan', () => ({
  mealPlanService: {
    recentMeals: jest.fn(),
    listPlannedMeals: jest.fn(),
    planMeals: jest.fn(),
    removePlannedMeal: jest.fn(),
    setCooked: jest.fn(),
  },
}))

const service = jest.mocked(mealPlanService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

function request(method: string, path = '', body?: unknown) {
  return new NextRequest(`http://localhost/api/meal-plan${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

const context = (id: string) => ({ params: Promise.resolve({ id }) })

const dinner = { recipeId: 3, date: '2026-10-12', slot: 'dinner' }
const cook = { ids: [4, 5], cooked: true, today: '2026-10-12' }

describe('app/api/meal-plan', () => {
  it('requires a signed-in user', async () => {
    signIn()

    const responses = await Promise.all([
      GET(request('GET', '?from=2026-10-12'), {}),
      POST(request('POST', '', { meals: [dinner] }), {}),
      PATCH(request('PATCH', '', cook), {}),
      DELETE(request('DELETE', '/5'), context('5')),
    ])

    expect(responses.map(response => response.status)).toEqual([
      401, 401, 401, 401,
    ])
    expect(service.listPlannedMeals).not.toHaveBeenCalled()
    expect(service.planMeals).not.toHaveBeenCalled()
    expect(service.setCooked).not.toHaveBeenCalled()
    expect(service.removePlannedMeal).not.toHaveBeenCalled()
  })

  describe('GET', () => {
    it('lists the meals from the day the browser asks for', async () => {
      signIn(1)
      service.listPlannedMeals.mockResolvedValue([
        { id: 9, ...dinner },
      ] as never)

      const response = await GET(request('GET', '?from=2026-10-12'), {})

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual({
        meals: [{ id: 9, ...dinner }],
      })
      expect(service.listPlannedMeals).toHaveBeenCalledWith(1, '2026-10-12')
    })

    it.each([[''], ['?from=tomorrow'], ['?from=2026-02-30']])(
      'needs a real day to list from (%s)',
      async query => {
        signIn(1)

        const response = await GET(request('GET', query), {})

        expect(response.status).toBe(400)
        await expect(response.json()).resolves.toMatchObject({
          error: 'INVALID_DATE',
        })
      },
    )
  })

  describe('POST', () => {
    it('plans the meals', async () => {
      signIn(1)
      service.planMeals.mockResolvedValue([{ id: 9, ...dinner }] as never)

      const response = await POST(request('POST', '', { meals: [dinner] }), {})

      expect(response.status).toBe(201)
      await expect(response.json()).resolves.toEqual({
        meals: [{ id: 9, ...dinner }],
      })
      expect(service.planMeals).toHaveBeenCalledWith(1, [dinner])
    })

    it.each([
      ['no meals', { meals: [] }],
      ['an unknown meal', { meals: [{ ...dinner, slot: 'brunch' }] }],
      ['a made-up day', { meals: [{ ...dinner, date: '2026-13-01' }] }],
      ['too many meals', { meals: Array.from({ length: 22 }, () => dinner) }],
      ['an id too big to store', { meals: [{ ...dinner, recipeId: 2 ** 31 }] }],
      ['something else', 'dinner'],
    ])('rejects %s', async (_, body) => {
      signIn(1)

      const response = await POST(request('POST', '', body), {})

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toMatchObject({
        error: 'INVALID_MEALS',
      })
      expect(service.planMeals).not.toHaveBeenCalled()
    })

    it('says when a recipe isn’t the user’s', async () => {
      signIn(1)
      service.planMeals.mockResolvedValue({
        error: 'NOT_FOUND',
        message: 'Some of those recipes aren’t in your recipes anymore.',
      })

      const response = await POST(request('POST', '', { meals: [dinner] }), {})

      expect(response.status).toBe(404)
    })
  })

  describe('PATCH', () => {
    it('marks meals cooked on the browser’s day', async () => {
      signIn(1)
      service.setCooked.mockResolvedValue(true)

      const response = await PATCH(request('PATCH', '', cook), {})

      expect(response.status).toBe(204)
      expect(service.setCooked).toHaveBeenCalledWith(1, [4, 5], '2026-10-12')
    })

    it('puts them back on the plan', async () => {
      signIn(1)
      service.setCooked.mockResolvedValue(true)

      const response = await PATCH(
        request('PATCH', '', { ...cook, cooked: false }),
        {},
      )

      expect(response.status).toBe(204)
      expect(service.setCooked).toHaveBeenCalledWith(1, [4, 5], undefined)
    })

    it.each([
      ['no meals', { ...cook, ids: [] }],
      ['an id that isn’t one', { ...cook, ids: ['5'] }],
      ['no day', { ids: [4], cooked: true }],
      ['no say whether', { ids: [4], today: '2026-10-12' }],
    ])('turns away %s', async (_, body) => {
      signIn(1)

      const response = await PATCH(request('PATCH', '', body), {})

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toMatchObject({
        error: 'INVALID_MEALS',
      })
      expect(service.setCooked).not.toHaveBeenCalled()
    })

    it('says when the meals aren’t on the plan', async () => {
      signIn(1)
      service.setCooked.mockResolvedValue(false)

      const response = await PATCH(request('PATCH', '', cook), {})

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toMatchObject({
        error: 'NOT_FOUND',
      })
    })
  })

  describe('DELETE', () => {
    it('takes a meal off the plan', async () => {
      signIn(1)
      service.removePlannedMeal.mockResolvedValue(true)

      const response = await DELETE(request('DELETE', '/5'), context('5'))

      expect(response.status).toBe(204)
      expect(service.removePlannedMeal).toHaveBeenCalledWith(1, 5)
    })

    it('says when the meal isn’t on the plan', async () => {
      signIn(1)
      service.removePlannedMeal.mockResolvedValue(false)

      const response = await DELETE(request('DELETE', '/5'), context('5'))

      expect(response.status).toBe(404)
    })

    it.each([['x'], ['1.5'], ['0'], [String(2 ** 31)]])(
      'ignores ids that aren’t ids (%s)',
      async id => {
        signIn(1)

        const response = await DELETE(request('DELETE', `/${id}`), context(id))

        expect(response.status).toBe(404)
        expect(service.removePlannedMeal).not.toHaveBeenCalled()
      },
    )
  })

  describe('history', () => {
    it('requires a signed-in user', async () => {
      signIn()

      const response = await HISTORY(
        request('GET', '/history?today=2026-10-12'),
        {},
      )

      expect(response.status).toBe(401)
      expect(service.recentMeals).not.toHaveBeenCalled()
    })

    it('asks for the day as YYYY-MM-DD', async () => {
      signIn(1)

      const response = await HISTORY(request('GET', '/history'), {})

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toMatchObject({
        error: 'INVALID_DATE',
      })
    })

    it('lists what was had up to the browser’s day', async () => {
      signIn(1)
      service.recentMeals.mockResolvedValue([
        { recipeId: 3, lastHad: '2026-10-08', times: 2 },
      ])

      const response = await HISTORY(
        request('GET', '/history?today=2026-10-12'),
        {},
      )

      await expect(response.json()).resolves.toEqual({
        recipes: [{ recipeId: 3, lastHad: '2026-10-08', times: 2 }],
      })
      expect(service.recentMeals).toHaveBeenCalledWith(1, '2026-10-12')
    })
  })
})
