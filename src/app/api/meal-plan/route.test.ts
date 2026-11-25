/** @jest-environment node */
import { after, NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { DELETE, PATCH as MOVE } from './[id]/route'
import { GET as COOKED } from './cooked/route'
import { GET as HISTORY } from './history/route'
import { GET, PATCH, POST } from './route'
import { planScopeFor } from '@/server/household/plan-scope'
import { mealPlanService } from '@/server/meal-plan'
import { planNoticeService } from '@/server/plan-notice'

jest.mock('next/server', () => ({
  ...jest.requireActual('next/server'),
  after: jest.fn(),
}))
jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household/plan-scope', () => ({ planScopeFor: jest.fn() }))
jest.mock('@/server/meal-plan', () => ({
  mealPlanService: {
    cookedMeals: jest.fn(),
    recentMeals: jest.fn(),
    listPlannedMeals: jest.fn(),
    makeMainDish: jest.fn(),
    moveMeal: jest.fn(),
    planMeals: jest.fn(),
    removePlannedMeal: jest.fn(),
    setCooked: jest.fn(),
  },
}))
jest.mock('@/server/plan-notice', () => ({
  planNoticeService: { tellHousehold: jest.fn() },
}))

const service = jest.mocked(mealPlanService)
const notices = jest.mocked(planNoticeService)
const scopeFor = jest.mocked(planScopeFor)

// The plans someone gets: their household's, or their own
const HOME = { name: 'household', userId: 1, householdId: 40 } as const
const ME = { name: 'me', userId: 1 } as const
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

function request(
  method: string,
  path = '',
  body?: unknown,
  headers?: HeadersInit,
) {
  return new NextRequest(`http://localhost/api/meal-plan${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

const context = (id: string) => ({ params: Promise.resolve({ id }) })

const dinner = { recipeId: 3, date: '2026-10-12', slot: 'dinner' }
const side = { recipeId: 4, date: '2026-10-12', slot: 'dinner' }

// Runs what was left for after the response, as Next does once it's sent
const afterResponse = () =>
  Promise.all(
    jest
      .mocked(after)
      .mock.calls.map(([task]) => (typeof task === 'function' ? task() : task)),
  )
const cook = { ids: [4, 5], cooked: true, today: '2026-10-12' }
// Where a dish moves to: Friday's lunch
const friday = { date: '2026-10-16', slot: 'lunch' }

beforeEach(() => {
  scopeFor.mockResolvedValue(HOME)
})

describe('app/api/meal-plan', () => {
  it('requires a signed-in user', async () => {
    signIn()

    const responses = await Promise.all([
      GET(request('GET', '?from=2026-10-12'), {}),
      POST(request('POST', '', { meals: [dinner] }), {}),
      PATCH(request('PATCH', '', cook), {}),
      DELETE(request('DELETE', '/5'), context('5')),
      MOVE(request('PATCH', '/5', friday), context('5')),
    ])

    expect(responses.map(response => response.status)).toEqual([
      401, 401, 401, 401, 401,
    ])
    expect(service.moveMeal).not.toHaveBeenCalled()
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
        scope: 'household',
      })
      // Asking for no plan in particular gets the household's
      expect(scopeFor).toHaveBeenCalledWith(1, undefined)
      expect(service.listPlannedMeals).toHaveBeenCalledWith(
        HOME,
        '2026-10-12',
        undefined,
      )
    })

    it.each([['household'], ['me']])(
      'lists the plan the browser asks for (%s)',
      async scope => {
        signIn(1)
        service.listPlannedMeals.mockResolvedValue([])

        await GET(request('GET', `?from=2026-10-12&scope=${scope}`), {})

        expect(scopeFor).toHaveBeenCalledWith(1, scope)
      },
    )

    it('says it’s the person’s own plan when they asked for a household they’re not in', async () => {
      signIn(1)
      scopeFor.mockResolvedValue(ME)
      service.listPlannedMeals.mockResolvedValue([])

      const response = await GET(
        request('GET', '?from=2026-10-12&scope=household'),
        {},
      )

      await expect(response.json()).resolves.toEqual({ meals: [], scope: 'me' })
      expect(service.listPlannedMeals).toHaveBeenCalledWith(
        ME,
        '2026-10-12',
        undefined,
      )
    })

    it('turns away a plan that isn’t one', async () => {
      signIn(1)

      const response = await GET(
        request('GET', '?from=2026-10-12&scope=everyone'),
        {},
      )

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_SCOPE',
        message: 'Say which plan it’s for: household or me.',
      })
      expect(scopeFor).not.toHaveBeenCalled()
      expect(service.listPlannedMeals).not.toHaveBeenCalled()
    })

    it('lists the meals between two days', async () => {
      signIn(1)
      service.listPlannedMeals.mockResolvedValue([])

      const response = await GET(
        request('GET', '?from=2026-10-04&to=2026-10-10'),
        {},
      )

      expect(response.status).toBe(200)
      expect(service.listPlannedMeals).toHaveBeenCalledWith(
        HOME,
        '2026-10-04',
        '2026-10-10',
      )
    })

    it.each([
      [''],
      ['?from=tomorrow'],
      ['?from=2026-02-30'],
      ['?from=2026-10-04&to=Saturday'],
      ['?from=2026-10-10&to=2026-10-04'],
    ])('needs real days to list (%s)', async query => {
      signIn(1)

      const response = await GET(request('GET', query), {})

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toMatchObject({
        error: 'INVALID_DATE',
      })
    })
  })

  describe('POST', () => {
    it('plans the meals', async () => {
      signIn(1)
      service.planMeals.mockResolvedValue([{ id: 9, ...dinner }] as never)

      const response = await POST(request('POST', '', { meals: [dinner] }), {})

      expect(response.status).toBe(201)
      await expect(response.json()).resolves.toEqual({
        meals: [{ id: 9, ...dinner }],
        scope: 'household',
      })
      expect(scopeFor).toHaveBeenCalledWith(1, undefined)
      expect(service.planMeals).toHaveBeenCalledWith(HOME, [dinner])
    })

    it('plans them on the plan the body names', async () => {
      signIn(1)
      scopeFor.mockResolvedValue(ME)
      service.planMeals.mockResolvedValue([])

      const response = await POST(
        request('POST', '', { meals: [dinner], scope: 'me' }),
        {},
      )

      await expect(response.json()).resolves.toEqual({ meals: [], scope: 'me' })
      expect(scopeFor).toHaveBeenCalledWith(1, 'me')
      expect(service.planMeals).toHaveBeenCalledWith(ME, [dinner])
    })

    it('turns away a plan that isn’t one', async () => {
      signIn(1)

      const response = await POST(
        request('POST', '', { meals: [dinner], scope: 7 }),
        {},
      )

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toMatchObject({
        error: 'INVALID_SCOPE',
      })
      expect(service.planMeals).not.toHaveBeenCalled()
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

    it('says when a recipe isn’t one the user can see', async () => {
      signIn(1)
      service.planMeals.mockResolvedValue({
        error: 'NOT_FOUND',
        message: 'Some of those recipes aren’t in your recipes anymore.',
      })

      const response = await POST(request('POST', '', { meals: [dinner] }), {})

      expect(response.status).toBe(404)
      expect(after).not.toHaveBeenCalled()
    })

    describe('telling the household', () => {
      it('tells its other members what was added to its plan, after the response', async () => {
        signIn(1)
        service.planMeals.mockResolvedValue([{ id: 9, ...dinner }] as never)

        const response = await POST(
          request('POST', '', { meals: [dinner] }),
          {},
        )

        expect(response.status).toBe(201)
        expect(after).toHaveBeenCalledTimes(1)
        expect(notices.tellHousehold).not.toHaveBeenCalled()
        await afterResponse()
        expect(notices.tellHousehold).toHaveBeenCalledWith(HOME, [
          { id: 9, ...dinner },
        ])
      })

      it('tells only of the meals added, not those on the plan already', async () => {
        signIn(1)
        // The main was planned already, so only the side was added
        service.planMeals.mockResolvedValue([{ id: 10, ...side }] as never)

        await POST(request('POST', '', { meals: [dinner, side] }), {})
        await afterResponse()

        expect(notices.tellHousehold).toHaveBeenCalledWith(HOME, [
          { id: 10, ...side },
        ])
      })

      it('tells nobody of a dish put back quietly, as Undo does', async () => {
        signIn(1)
        service.planMeals.mockResolvedValue([{ id: 9, ...dinner }] as never)

        const response = await POST(
          request('POST', '', { meals: [dinner], quiet: true }),
          {},
        )

        expect(response.status).toBe(201)
        expect(service.planMeals).toHaveBeenCalledWith(HOME, [dinner])
        expect(after).not.toHaveBeenCalled()
        expect(notices.tellHousehold).not.toHaveBeenCalled()
      })

      it('puts a dish back as its meal’s main dish, as Undo does', async () => {
        signIn(1)
        const main = { ...dinner, main: true }
        service.planMeals.mockResolvedValue([{ id: 9, ...main }] as never)

        const response = await POST(
          request('POST', '', { meals: [main], quiet: true }),
          {},
        )

        expect(response.status).toBe(201)
        await expect(response.json()).resolves.toEqual({
          meals: [{ id: 9, ...main }],
          scope: 'household',
        })
        expect(service.planMeals).toHaveBeenCalledWith(HOME, [main])
      })

      it.each([
        ['a dish added, not put back', { meals: [{ ...dinner, main: true }] }],
        [
          'a main that isn’t yes or no',
          { meals: [{ ...dinner, main: 'yes' }], quiet: true },
        ],
      ])('turns away a main dish on %s', async (_, body) => {
        signIn(1)

        const response = await POST(request('POST', '', body), {})

        expect(response.status).toBe(400)
        await expect(response.json()).resolves.toMatchObject({
          error: 'INVALID_MEALS',
        })
        expect(service.planMeals).not.toHaveBeenCalled()
      })

      it('turns away a quiet that isn’t yes or no', async () => {
        signIn(1)

        const response = await POST(
          request('POST', '', { meals: [dinner], quiet: 'yes' }),
          {},
        )

        expect(response.status).toBe(400)
        expect(service.planMeals).not.toHaveBeenCalled()
      })

      it('tells nobody when nothing was added', async () => {
        signIn(1)
        service.planMeals.mockResolvedValue([])

        const response = await POST(
          request('POST', '', { meals: [dinner] }),
          {},
        )

        expect(response.status).toBe(201)
        expect(after).not.toHaveBeenCalled()
      })

      it('tells nobody of meals on the person’s own plan', async () => {
        signIn(1)
        scopeFor.mockResolvedValue(ME)
        service.planMeals.mockResolvedValue([{ id: 9, ...dinner }] as never)

        await POST(request('POST', '', { meals: [dinner], scope: 'me' }), {})

        expect(after).not.toHaveBeenCalled()
      })

      it('tells nobody when the household’s plan was asked for out of one, which gets their own', async () => {
        signIn(1)
        scopeFor.mockResolvedValue(ME)
        service.planMeals.mockResolvedValue([{ id: 9, ...dinner }] as never)

        const response = await POST(
          request('POST', '', { meals: [dinner], scope: 'household' }),
          {},
        )

        await expect(response.json()).resolves.toMatchObject({ scope: 'me' })
        expect(after).not.toHaveBeenCalled()
        expect(notices.tellHousehold).not.toHaveBeenCalled()
      })
    })
  })

  describe('PATCH', () => {
    it('marks meals cooked on the browser’s day', async () => {
      signIn(1)
      service.setCooked.mockResolvedValue(true)

      const response = await PATCH(request('PATCH', '', cook), {})

      expect(response.status).toBe(204)
      expect(scopeFor).toHaveBeenCalledWith(1, undefined)
      expect(service.setCooked).toHaveBeenCalledWith(HOME, [4, 5], '2026-10-12')
    })

    it('marks meals on the plan the body names', async () => {
      signIn(1)
      scopeFor.mockResolvedValue(ME)
      service.setCooked.mockResolvedValue(true)

      await PATCH(request('PATCH', '', { ...cook, scope: 'me' }), {})

      expect(scopeFor).toHaveBeenCalledWith(1, 'me')
      expect(service.setCooked).toHaveBeenCalledWith(ME, [4, 5], '2026-10-12')
    })

    it('puts them back on the plan', async () => {
      signIn(1)
      service.setCooked.mockResolvedValue(true)

      const response = await PATCH(
        request('PATCH', '', { ...cook, cooked: false }),
        {},
      )

      expect(response.status).toBe(204)
      expect(service.setCooked).toHaveBeenCalledWith(HOME, [4, 5], undefined)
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

    it('turns away a plan that isn’t one', async () => {
      signIn(1)

      const response = await PATCH(
        request('PATCH', '', { ...cook, scope: 'theirs' }),
        {},
      )

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toMatchObject({
        error: 'INVALID_SCOPE',
      })
      expect(service.setCooked).not.toHaveBeenCalled()
    })

    // On another plan, or gone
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
      // A request without a body asks for no plan in particular
      expect(scopeFor).toHaveBeenCalledWith(1, undefined)
      expect(service.removePlannedMeal).toHaveBeenCalledWith(HOME, 5)
    })

    it('takes it off the plan the body names', async () => {
      signIn(1)
      scopeFor.mockResolvedValue(ME)
      service.removePlannedMeal.mockResolvedValue(true)

      const response = await DELETE(
        request('DELETE', '/5', { scope: 'me' }),
        context('5'),
      )

      expect(response.status).toBe(204)
      expect(scopeFor).toHaveBeenCalledWith(1, 'me')
      expect(service.removePlannedMeal).toHaveBeenCalledWith(ME, 5)
    })

    it('turns away a plan that isn’t one', async () => {
      signIn(1)

      const response = await DELETE(
        request('DELETE', '/5', { scope: 'all' }),
        context('5'),
      )

      expect(response.status).toBe(400)
      expect(service.removePlannedMeal).not.toHaveBeenCalled()
    })

    // On another plan, or gone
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

  describe('PATCH a meal', () => {
    const moved = { id: 5, recipeId: 3, ...friday }

    it('moves it in place on the household’s plan, telling nobody', async () => {
      signIn(1)
      service.moveMeal.mockResolvedValue(moved as never)

      const response = await MOVE(
        request('PATCH', '/5', friday, { 'sec-fetch-site': 'same-origin' }),
        context('5'),
      )

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual({
        meal: moved,
        scope: 'household',
      })
      expect(scopeFor).toHaveBeenCalledWith(1, undefined)
      expect(service.moveMeal).toHaveBeenCalledWith(HOME, 5, friday)
      expect(after).not.toHaveBeenCalled()
      expect(notices.tellHousehold).not.toHaveBeenCalled()
    })

    it('moves it on the plan the body names', async () => {
      signIn(1)
      scopeFor.mockResolvedValue(ME)
      service.moveMeal.mockResolvedValue(moved as never)

      const response = await MOVE(
        request('PATCH', '/5', { ...friday, scope: 'me' }),
        context('5'),
      )

      await expect(response.json()).resolves.toMatchObject({ scope: 'me' })
      expect(scopeFor).toHaveBeenCalledWith(1, 'me')
      expect(service.moveMeal).toHaveBeenCalledWith(ME, 5, friday)
    })

    it('moves it back as its meal’s main dish, as Undo does', async () => {
      signIn(1)
      service.moveMeal.mockResolvedValue({ ...moved, main: true } as never)

      const response = await MOVE(
        request('PATCH', '/5', { ...friday, main: true }),
        context('5'),
      )

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual({
        meal: { ...moved, main: true },
        scope: 'household',
      })
      expect(service.moveMeal).toHaveBeenCalledWith(HOME, 5, {
        ...friday,
        main: true,
      })
      expect(service.makeMainDish).not.toHaveBeenCalled()
    })

    it('makes it its meal’s main dish on the plan the body names, telling nobody', async () => {
      signIn(1)
      scopeFor.mockResolvedValue(ME)
      const main = { id: 5, recipeId: 3, date: '2026-10-12', slot: 'dinner' }
      service.makeMainDish.mockResolvedValue({ ...main, main: true } as never)

      const response = await MOVE(
        request('PATCH', '/5', { main: true, scope: 'me' }),
        context('5'),
      )

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual({
        meal: { ...main, main: true },
        scope: 'me',
      })
      expect(scopeFor).toHaveBeenCalledWith(1, 'me')
      expect(service.makeMainDish).toHaveBeenCalledWith(ME, 5)
      expect(service.moveMeal).not.toHaveBeenCalled()
      expect(after).not.toHaveBeenCalled()
    })

    it('says when the dish to make the main one isn’t on the plan', async () => {
      signIn(1)
      const failure = {
        error: 'NOT_FOUND',
        message: 'That meal isn’t on your plan.',
      } as const
      service.makeMainDish.mockResolvedValue(failure)

      const response = await MOVE(
        request('PATCH', '/5', { main: true }),
        context('5'),
      )

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it('turns away a move from another site', async () => {
      signIn(1)

      const response = await MOVE(
        request('PATCH', '/5', friday, { 'sec-fetch-site': 'cross-site' }),
        context('5'),
      )

      expect(response.status).toBe(403)
      await expect(response.json()).resolves.toMatchObject({
        error: 'CROSS_SITE',
      })
      expect(service.moveMeal).not.toHaveBeenCalled()
    })

    it.each([
      ['no meal', { date: '2026-10-16' }],
      ['an unknown meal', { ...friday, slot: 'brunch' }],
      ['a made-up day', { ...friday, date: '2026-02-30' }],
      ['no day', { slot: 'lunch' }],
      ['something else', 'lunch'],
      ['nothing', undefined],
      ['a main that isn’t yes', { main: false }],
      ['a main that isn’t yes or no', { ...friday, main: 'yes' }],
      ['a main with half a move', { main: true, date: '2026-10-16' }],
    ])('turns away %s', async (_, body) => {
      signIn(1)

      const response = await MOVE(request('PATCH', '/5', body), context('5'))

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toMatchObject({
        error: 'INVALID_MEAL',
      })
      expect(service.moveMeal).not.toHaveBeenCalled()
      expect(service.makeMainDish).not.toHaveBeenCalled()
    })

    it('turns away a plan that isn’t one', async () => {
      signIn(1)

      const response = await MOVE(
        request('PATCH', '/5', { ...friday, scope: 'ours' }),
        context('5'),
      )

      expect(response.status).toBe(400)
      expect(service.moveMeal).not.toHaveBeenCalled()
    })

    it.each([['x'], ['0'], [String(2 ** 31)]])(
      'ignores ids that aren’t ids (%s)',
      async id => {
        signIn(1)

        const response = await MOVE(
          request('PATCH', `/${id}`, friday),
          context(id),
        )

        expect(response.status).toBe(404)
        expect(service.moveMeal).not.toHaveBeenCalled()
      },
    )

    // On another plan, cooked, or gone
    it('says when the meal isn’t on the plan', async () => {
      signIn(1)
      const failure = {
        error: 'NOT_FOUND',
        message: 'That meal isn’t on your plan.',
      } as const
      service.moveMeal.mockResolvedValue(failure)

      const response = await MOVE(request('PATCH', '/5', friday), context('5'))

      expect(response.status).toBe(404)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it('says when the plan has its recipe for that meal already', async () => {
      signIn(1)
      const failure = {
        error: 'ALREADY_PLANNED',
        message: 'It’s planned for that meal already.',
      } as const
      service.moveMeal.mockResolvedValue(failure)

      const response = await MOVE(request('PATCH', '/5', friday), context('5'))

      expect(response.status).toBe(409)
      await expect(response.json()).resolves.toEqual(failure)
    })
  })

  describe('cooked', () => {
    it('requires a signed-in user', async () => {
      signIn()

      const response = await COOKED(
        request('GET', '/cooked?since=2026-07-13&until=2026-10-10'),
        {},
      )

      expect(response.status).toBe(401)
      expect(service.cookedMeals).not.toHaveBeenCalled()
    })

    it('lists what was cooked between the days asked for', async () => {
      signIn(1)
      const cooked = {
        meals: [
          {
            id: 4,
            recipeId: 3,
            date: '2026-10-09',
            slot: 'dinner' as const,
            cookedOn: '2026-10-09',
            title: 'Chili',
          },
        ],
        earlier: false,
      }
      service.cookedMeals.mockResolvedValue(cooked)

      const response = await COOKED(
        request('GET', '/cooked?since=2026-07-13&until=2026-10-10'),
        {},
      )

      await expect(response.json()).resolves.toEqual({
        ...cooked,
        scope: 'household',
      })
      expect(scopeFor).toHaveBeenCalledWith(1, undefined)
      expect(service.cookedMeals).toHaveBeenCalledWith(
        HOME,
        '2026-07-13',
        '2026-10-10',
      )
    })

    it('lists what was cooked on the plan asked for', async () => {
      signIn(1)
      scopeFor.mockResolvedValue(ME)
      service.cookedMeals.mockResolvedValue({ meals: [], earlier: false })

      const response = await COOKED(
        request('GET', '/cooked?since=2026-07-13&until=2026-10-10&scope=me'),
        {},
      )

      await expect(response.json()).resolves.toEqual({
        meals: [],
        earlier: false,
        scope: 'me',
      })
      expect(scopeFor).toHaveBeenCalledWith(1, 'me')
      expect(service.cookedMeals).toHaveBeenCalledWith(
        ME,
        '2026-07-13',
        '2026-10-10',
      )
    })

    it.each([
      ['no days', ''],
      ['days out of order', '?since=2026-10-10&until=2026-10-01'],
      ['a day that isn’t one', '?since=2026-07-13&until=today'],
      ['a plan that isn’t one', '?since=2026-07-13&until=2026-10-10&scope=x'],
    ])('turns away %s', async (_, query) => {
      signIn(1)

      const response = await COOKED(request('GET', `/cooked${query}`), {})

      expect(response.status).toBe(400)
      expect(service.cookedMeals).not.toHaveBeenCalled()
    })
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
        scope: 'household',
      })
      expect(scopeFor).toHaveBeenCalledWith(1, undefined)
      expect(service.recentMeals).toHaveBeenCalledWith(HOME, '2026-10-12')
    })

    it('looks back on the plan asked for', async () => {
      signIn(1)
      scopeFor.mockResolvedValue(ME)
      service.recentMeals.mockResolvedValue([])

      const response = await HISTORY(
        request('GET', '/history?today=2026-10-12&scope=me'),
        {},
      )

      await expect(response.json()).resolves.toEqual({
        recipes: [],
        scope: 'me',
      })
      expect(scopeFor).toHaveBeenCalledWith(1, 'me')
      expect(service.recentMeals).toHaveBeenCalledWith(ME, '2026-10-12')
    })

    it('turns away a plan that isn’t one', async () => {
      signIn(1)

      const response = await HISTORY(
        request('GET', '/history?today=2026-10-12&scope=x'),
        {},
      )

      expect(response.status).toBe(400)
      expect(service.recentMeals).not.toHaveBeenCalled()
    })
  })
})
