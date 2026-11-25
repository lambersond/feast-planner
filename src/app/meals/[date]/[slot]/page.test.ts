/** @jest-environment node */
import { notFound, redirect } from 'next/navigation'
import MealRoute, { generateMetadata } from './page'
import { MealPage } from '@/components/meal-plan/meal-page'
import { getSessionUserId } from '@/lib/auth'
import { mealPlanService } from '@/server/meal-plan'

jest.mock('next/navigation', () => ({
  notFound: jest.fn(() => {
    throw new Error('NOT_FOUND')
  }),
  redirect: jest.fn((to: string) => {
    throw new Error(`REDIRECT ${to}`)
  }),
}))
jest.mock('@/lib/auth', () => ({ getSessionUserId: jest.fn() }))
jest.mock('@/server/meal-plan', () => ({
  mealPlanService: { getMeal: jest.fn() },
}))
jest.mock('@/components/meal-plan/meal-page', () => ({ MealPage: () => {} }))

const MEAL = {
  scope: 'household',
  justYou: false,
  dishes: [{ id: 12, recipeId: 4, date: '2026-11-25', slot: 'dinner' }],
}

const pageFor = (
  date: string,
  slot: string,
  query: Record<string, string | string[]> = {},
) =>
  MealRoute({
    params: Promise.resolve({ date, slot }),
    searchParams: Promise.resolve(query),
  })

const metadataFor = (date: string, slot: string) =>
  generateMetadata({
    params: Promise.resolve({ date, slot }),
    searchParams: Promise.resolve({}),
  })

beforeEach(() => {
  jest.mocked(getSessionUserId).mockResolvedValue(7)
  jest.mocked(mealPlanService.getMeal).mockResolvedValue(MEAL as never)
})

describe('app/meals/[date]/[slot] page', () => {
  it('shows the household’s meal, on the dish asked for, going back where it was opened from', async () => {
    const page = await pageFor('2026-11-25', 'dinner', {
      dish: '12',
      from: 'plan',
    })

    expect(page.type).toBe(MealPage)
    expect(page.props).toEqual({
      time: { date: '2026-11-25', slot: 'dinner' },
      meal: MEAL,
      dishId: 12,
      from: 'plan',
    })
    expect(mealPlanService.getMeal).toHaveBeenCalledWith(7, undefined, {
      date: '2026-11-25',
      slot: 'dinner',
    })
  })

  it('shows the person’s own plan’s meal when it asks for it, on its main dish, going back to the Week', async () => {
    const page = await pageFor('2026-11-25', 'dinner', {
      plan: 'me',
      dish: 'chili',
    })

    expect(page.props).toMatchObject({ dishId: undefined, from: 'week' })
    expect(mealPlanService.getMeal).toHaveBeenCalledWith(
      7,
      'me',
      expect.anything(),
    )
  })

  it.each([
    ['a day that isn’t one', '2026-13-40', 'dinner', {}],
    ['a meal that isn’t one', '2026-11-25', 'supper', {}],
    ['a plan that isn’t one', '2026-11-25', 'dinner', { plan: 'theirs' }],
  ])('finds nothing for %s', async (_, date, slot, query) => {
    await expect(pageFor(date, slot, query)).rejects.toThrow('NOT_FOUND')
    expect(notFound).toHaveBeenCalled()
    expect(mealPlanService.getMeal).not.toHaveBeenCalled()
  })

  it('finds nothing when nothing’s planned for the meal', async () => {
    jest.mocked(mealPlanService.getMeal).mockResolvedValue(undefined as never)

    await expect(pageFor('2026-11-25', 'lunch')).rejects.toThrow('NOT_FOUND')
  })

  it('sends someone signed out to the home page', async () => {
    jest.mocked(getSessionUserId).mockResolvedValue(undefined as never)

    await expect(pageFor('2026-11-25', 'dinner')).rejects.toThrow('REDIRECT /')
    expect(redirect).toHaveBeenCalledWith('/')
    expect(mealPlanService.getMeal).not.toHaveBeenCalled()
  })
})

describe('app/meals/[date]/[slot] metadata', () => {
  it('names the meal by its day, kept out of search', async () => {
    await expect(metadataFor('2026-11-25', 'dinner')).resolves.toEqual({
      title: 'Dinner, Wed Nov 25 | Feast Planner',
      robots: { index: false, follow: false },
    })
  })

  it('says when there’s no such meal', async () => {
    await expect(metadataFor('someday', 'dinner')).resolves.toMatchObject({
      title: 'Meal not found | Feast Planner',
    })
  })
})
