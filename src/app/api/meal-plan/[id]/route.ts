import { NextResponse } from 'next/server'
import { errorResponse, withUser } from '@/lib/auth-handlers'
import { mealPlanService } from '@/server/meal-plan'
import { parseId } from '@/utils/parse-id'

type Context = { params: Promise<{ id: string }> }

export const DELETE = withUser<Context>(async (_req, { params }, user) => {
  const { id: rawId } = await params
  const id = parseId(rawId)
  if (!id || !(await mealPlanService.removePlannedMeal(user.id, id))) {
    return errorResponse('NOT_FOUND', 'That meal isn’t on your plan.', 404)
  }

  return new NextResponse(undefined, { status: 204 })
})
