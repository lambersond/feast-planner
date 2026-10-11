import { type NextRequest, NextResponse } from 'next/server'
import { errorResponse, withUser } from '@/lib/auth-handlers'
import { dateKeySchema } from '@/schemas/meal-plan-schema'
import { mealPlanService } from '@/server/meal-plan'

/**
 * The recipes the user had in the weeks up to today, so picking can favor
 * ones they haven't had lately. The browser says which day it is, since
 * only it knows the user's time zone.
 */
export const GET = withUser(async (req: NextRequest, _context, user) => {
  const today = dateKeySchema.safeParse(req.nextUrl.searchParams.get('today'))
  if (!today.success) {
    return errorResponse(
      'INVALID_DATE',
      'Give the day to look back from as YYYY-MM-DD.',
      400,
    )
  }

  const recipes = await mealPlanService.recentMeals(user.id, today.data)
  return NextResponse.json({ recipes })
})
