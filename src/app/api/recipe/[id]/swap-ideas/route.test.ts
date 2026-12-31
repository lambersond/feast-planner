/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from './route'
import { recipeService } from '@/server/recipe'
import { swapIdeasService } from '@/server/swap-ideas'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/recipe', () => ({
  recipeService: { getRecipe: jest.fn() },
}))
jest.mock('@/server/swap-ideas', () => ({
  swapIdeasService: { swapIdeasFor: jest.fn() },
}))

const swapIdeasFor = jest.mocked(swapIdeasService.swapIdeasFor)

const RECIPE = {
  id: 3,
  title: 'Chili',
  ingredients: [{ quantity: '1 lb', name: 'ground beef' }],
}
const IDEAS = {
  ideas: [
    {
      line: 0,
      use: 'Ground turkey',
      reason: 'less-saturated-fat' as const,
      how: 'same-amount' as const,
      insteadOf: 'ground beef',
    },
  ],
  cut: false,
}

// What the recipe page asks, naming the lines it's about as it has them
const WHOLE = { goal: 'other', names: ['ground beef'] }

// As the recipe page asks, from Feast Planner itself
const ask = (body: unknown, id = '3', site = 'same-origin') =>
  POST(
    new NextRequest(`http://localhost/api/recipe/${id}/swap-ideas`, {
      method: 'POST',
      headers: { 'sec-fetch-site': site },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  )

beforeEach(() => {
  jest.mocked(getToken).mockResolvedValue({ id: 7 } as never)
  jest.mocked(recipeService.getRecipe).mockResolvedValue(RECIPE as never)
  swapIdeasFor.mockResolvedValue(IDEAS)
})

describe('app/api/recipe/[id]/swap-ideas', () => {
  it('gives swap ideas for a recipe the person can see, read by its id', async () => {
    const response = await ask({
      goal: 'healthier',
      line: 0,
      names: ['ground beef'],
    })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(IDEAS)
    expect(recipeService.getRecipe).toHaveBeenCalledWith(3, 7)
    expect(swapIdeasFor).toHaveBeenCalledWith(7, RECIPE, {
      goal: 'healthier',
      line: 0,
      names: ['ground beef'],
    })
  })

  it('turns away an ask from another site', async () => {
    const response = await ask(WHOLE, '3', 'cross-site')

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toEqual({
      error: 'CROSS_SITE',
      message: 'Swap ideas can only be asked for from Feast Planner.',
    })
    expect(swapIdeasFor).not.toHaveBeenCalled()
  })

  it.each([
    ['an id that isn’t one', 'soup'],
    ['a recipe the person can’t see', '3'],
  ])('answers %s as a recipe not found', async (_case, id) => {
    jest.mocked(recipeService.getRecipe).mockResolvedValue(undefined as never)

    const response = await ask(WHOLE, id)

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({
      error: 'NOT_FOUND',
      message: 'That recipe doesn’t exist.',
    })
    expect(swapIdeasFor).not.toHaveBeenCalled()
  })

  it.each([
    ['no goal', { ...WHOLE, goal: undefined }],
    ['a goal that isn’t one', { ...WHOLE, goal: 'cheaper' }],
    ['a line before the first', { ...WHOLE, line: -1 }],
    ['a line past the first 60', { ...WHOLE, line: 60 }],
    ['a line that isn’t whole', { ...WHOLE, line: 1.5 }],
    ['no names of the lines it’s about', { goal: 'other' }],
    ['two names for one line', { ...WHOLE, line: 0, names: ['a', 'b'] }],
    [
      'more names than the first 60',
      { ...WHOLE, names: Array.from({ length: 61 }, () => 'a') },
    ],
    ['a name past 300 characters', { ...WHOLE, names: ['a'.repeat(301)] }],
  ])('refuses an ask with %s', async (_case, body) => {
    const response = await ask(body)

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: 'INVALID_ASK',
      message:
        'Swap ideas can be asked for the whole recipe or one of its first 60 ingredients.',
    })
    expect(recipeService.getRecipe).not.toHaveBeenCalled()
  })

  it.each([
    ['CHANGED', 409],
    ['AI_LIMIT', 429],
    ['AI_FAILED', 502],
    ['AI_UNAVAILABLE', 503],
  ] as const)('says why there are none: %s is %i', async (error, status) => {
    swapIdeasFor.mockResolvedValue({ error, message: 'Why.' })

    const response = await ask(WHOLE)

    expect(response.status).toBe(status)
    await expect(response.json()).resolves.toEqual({ error, message: 'Why.' })
  })
})
