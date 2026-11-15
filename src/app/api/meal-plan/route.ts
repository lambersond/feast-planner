import { after, type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requestedPlan, scopeIn } from '@/app/api/requested-plan'
import { done } from '@/app/api/responses'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import {
  cookMealsSchema,
  dateKeySchema,
  planMealsSchema,
} from '@/schemas/meal-plan-schema'
import { mealPlanService } from '@/server/meal-plan'
import { planNoticeService } from '@/server/plan-notice'

/**
 * The plan's meals from the day `from` on, or up to the day `to`. The
 * browser says which days, since only it knows the user's time zone.
 */
export const GET = withUser(async (req: NextRequest, _context, user) => {
  const params = req.nextUrl.searchParams
  const from = dateKeySchema.safeParse(params.get('from'))
  const to = dateKeySchema.optional().safeParse(params.get('to') ?? undefined)
  if (!from.success || !to.success) {
    return errorResponse(
      'INVALID_DATE',
      'Give the days to list as YYYY-MM-DD.',
      400,
    )
  }
  if (to.data && to.data < from.data) {
    return errorResponse(
      'INVALID_DATE',
      'The last day to list can’t come before the first.',
      400,
    )
  }
  const scope = await requestedPlan(user.id, params.get('scope'))
  if (scope instanceof Response) return scope

  const meals = await mealPlanService.listPlannedMeals(
    scope,
    from.data,
    to.data,
  )
  return NextResponse.json({ meals, scope: scope.name })
})

/**
 * Adds meals to the plan. When they're on the household's, its other
 * members are told what was added, after the response, so planning never
 * waits on that or fails because of it; unless the body says `quiet`, as
 * when a dish just taken off is put back.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const body = await readJson(req)
  const parsed = planMealsSchema.safeParse(body)
  if (!parsed.success) {
    return errorResponse('INVALID_MEALS', z.prettifyError(parsed.error), 400)
  }
  const scope = await requestedPlan(user.id, scopeIn(body))
  if (scope instanceof Response) return scope

  const result = await mealPlanService.planMeals(scope, parsed.data.meals)
  if ('error' in result) return NextResponse.json(result, { status: 404 })
  // Meals already on the plan were skipped, so only those added are told of
  const tell = scope.name === 'household' && !parsed.data.quiet
  if (tell && result.length > 0) {
    after(() => planNoticeService.tellHousehold(scope, result))
  }

  return NextResponse.json(
    { meals: result, scope: scope.name },
    { status: 201 },
  )
})

/**
 * Marks meals cooked, which takes them off the plan, or puts them back on.
 * Ones of days before the browser's today count as cooked on their own day.
 */
export const PATCH = withUser(async (req: NextRequest, _context, user) => {
  const body = await readJson(req)
  const parsed = cookMealsSchema.safeParse(body)
  if (!parsed.success) {
    return errorResponse('INVALID_MEALS', z.prettifyError(parsed.error), 400)
  }
  const scope = await requestedPlan(user.id, scopeIn(body))
  if (scope instanceof Response) return scope

  const { ids, cooked, today } = parsed.data
  const found = await mealPlanService.setCooked(
    scope,
    ids,
    cooked ? today : undefined,
  )
  if (!found) {
    return errorResponse('NOT_FOUND', 'Those meals aren’t on your plan.', 404)
  }

  return done()
})
