import { type NextRequest, NextResponse } from 'next/server'
import { errorResponse, withUser } from '@/lib/auth-handlers'
import { dateKeySchema } from '@/schemas/meal-plan-schema'
import { mealPlanService } from '@/server/meal-plan'

/**
 * The recipes the user had in the weeks before a day, today for the
 * browser, so picking can favor ones they haven't had lately.
 */
export const GET = withUser(async (req: NextRequest, _context, user) => {
  const before = dateKeySchema.safeParse(req.nextUrl.searchParams.get('before'))
  if (!before.success) {
    return errorResponse(
      'INVALID_DATE',
      'Give the day to look back from as YYYY-MM-DD.',
      400,
    )
  }

  const recipes = await mealPlanService.recentMeals(user.id, before.data)
  return NextResponse.json({ recipes })
})
