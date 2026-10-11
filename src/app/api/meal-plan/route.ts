import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import {
  cookMealsSchema,
  dateKeySchema,
  planMealsSchema,
} from '@/schemas/meal-plan-schema'
import { mealPlanService } from '@/server/meal-plan'

// The browser says which day it is, since only it knows the user's time zone
export const GET = withUser(async (req: NextRequest, _context, user) => {
  const from = dateKeySchema.safeParse(req.nextUrl.searchParams.get('from'))
  if (!from.success) {
    return errorResponse(
      'INVALID_DATE',
      'Give the first day to list as YYYY-MM-DD.',
      400,
    )
  }

  const meals = await mealPlanService.listPlannedMeals(user.id, from.data)
  return NextResponse.json({ meals })
})

export const POST = withUser(async (req: NextRequest, _context, user) => {
  const parsed = planMealsSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse('INVALID_MEALS', z.prettifyError(parsed.error), 400)
  }

  const result = await mealPlanService.planMeals(user.id, parsed.data.meals)
  if ('error' in result) return NextResponse.json(result, { status: 404 })

  return NextResponse.json({ meals: result }, { status: 201 })
})

/** Marks meals cooked, which takes them off the plan, or puts them back on. */
export const PATCH = withUser(async (req: NextRequest, _context, user) => {
  const parsed = cookMealsSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse('INVALID_MEALS', z.prettifyError(parsed.error), 400)
  }

  const { ids, cooked, today } = parsed.data
  const found = await mealPlanService.setCooked(
    user.id,
    ids,
    cooked ? today : undefined,
  )
  if (!found) {
    return errorResponse('NOT_FOUND', 'Those meals aren’t on your plan.', 404)
  }

  return new NextResponse(undefined, { status: 204 })
})
