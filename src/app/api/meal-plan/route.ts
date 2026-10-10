import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { dateKeySchema, planMealsSchema } from '@/schemas/meal-plan-schema'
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
