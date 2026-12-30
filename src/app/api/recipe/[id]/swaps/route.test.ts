/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { PUT } from './route'
import { planScopeFor } from '@/server/household/plan-scope'
import { type SwapFailure, swapService } from '@/server/pantry'
import { recipeService } from '@/server/recipe'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/household/plan-scope', () => ({ planScopeFor: jest.fn() }))
jest.mock('@/server/pantry', () => ({
  swapService: { saveSwaps: jest.fn() },
}))
jest.mock('@/server/recipe', () => ({
  recipeService: { getRecipe: jest.fn() },
}))

const SCOPE = { name: 'household', userId: 7, householdId: 40 } as const
const RECIPE = {
  id: 3,
  ingredients: [{ quantity: '1 lb', name: 'ground beef' }],
}
const SWAPS = [{ insteadOf: 'ground beef', use: 'Ground turkey' }]

const send = (body: unknown, id = '3', site = 'same-origin') =>
  PUT(
    new NextRequest(`http://localhost/api/recipe/${id}/swaps`, {
      method: 'PUT',
      headers: { 'sec-fetch-site': site },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  )

beforeEach(() => {
  jest.mocked(getToken).mockResolvedValue({ id: 7 } as never)
  jest.mocked(planScopeFor).mockResolvedValue(SCOPE)
  jest.mocked(recipeService.getRecipe).mockResolvedValue(RECIPE as never)
  jest.mocked(swapService.saveSwaps).mockResolvedValue(undefined as never)
})

describe('app/api/recipe/[id]/swaps', () => {
  it('keeps the set for the recipe in the person’s kitchen, as planScopeFor gives it', async () => {
    const response = await send({ swaps: SWAPS })

    expect(response.status).toBe(204)
    expect(recipeService.getRecipe).toHaveBeenCalledWith(3, 7)
    expect(planScopeFor).toHaveBeenCalledWith(7)
    expect(swapService.saveSwaps).toHaveBeenCalledWith(SCOPE, RECIPE, SWAPS)
  })

  it('turns away a change from another site', async () => {
    const response = await send({ swaps: SWAPS }, '3', 'cross-site')

    expect(response.status).toBe(403)
    expect(swapService.saveSwaps).not.toHaveBeenCalled()
  })

  it.each([
    ['an id that isn’t one', 'soup'],
    ['a recipe the person can’t see', '3'],
  ])('answers %s as a recipe not found', async (_case, id) => {
    jest.mocked(recipeService.getRecipe).mockResolvedValue(undefined as never)

    const response = await send({ swaps: SWAPS }, id)

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({
      error: 'NOT_FOUND',
      message: 'That recipe doesn’t exist.',
    })
    expect(swapService.saveSwaps).not.toHaveBeenCalled()
  })

  it.each([
    [
      'more swaps than a recipe has lines',
      { swaps: Array.from({ length: 201 }, () => SWAPS[0]) },
    ],
    [
      'a swap longer than 80 characters',
      { swaps: [{ insteadOf: 'ground beef', use: 'a'.repeat(81) }] },
    ],
    ['an empty swap', { swaps: [{ insteadOf: 'ground beef', use: '  ' }] }],
    ['a swap for no need', { swaps: [{ use: 'Ground turkey' }] }],
  ])('refuses %s', async (_case, body) => {
    const response = await send(body)

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: 'INVALID_SWAPS',
      message: 'Write each swap in up to 80 characters.',
    })
    expect(swapService.saveSwaps).not.toHaveBeenCalled()
  })

  it.each<[string, SwapFailure, number]>([
    [
      'a recipe that changed',
      { error: 'CHANGED', message: 'This recipe has changed.' },
      409,
    ],
    [
      'a full kitchen',
      { error: 'FULL', message: 'You’ve kept 300 swaps.' },
      422,
    ],
    [
      'a box’s own refusal, naming its need',
      {
        error: 'NOT_A_FOOD',
        message: 'Write a food.',
        insteadOf: 'ground beef',
      },
      422,
    ],
  ])(
    'answers %s with the service’s words and %i',
    async (_case, failure, status) => {
      jest.mocked(swapService.saveSwaps).mockResolvedValue(failure)

      const response = await send({ swaps: SWAPS })

      expect(response.status).toBe(status)
      await expect(response.json()).resolves.toEqual(failure)
    },
  )
})
