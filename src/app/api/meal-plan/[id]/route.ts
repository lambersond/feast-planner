import { type NextRequest, NextResponse } from 'next/server'
import { requestedPlan, scopeIn } from '../requested-plan'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { mealPlanService } from '@/server/meal-plan'
import { parseId } from '@/utils/parse-id'

type Context = { params: Promise<{ id: string }> }

const NOT_FOUND = 'That meal isn’t on your plan.'

/** Takes a meal off the plan the body names, the household's unless it says. */
export const DELETE = withUser<Context>(
  async (req: NextRequest, { params }, user) => {
    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) return errorResponse('NOT_FOUND', NOT_FOUND, 404)
    // A request without a body asks for no plan in particular
    const scope = await requestedPlan(user.id, scopeIn(await readJson(req)))
    if (scope instanceof Response) return scope

    if (!(await mealPlanService.removePlannedMeal(scope, id))) {
      return errorResponse('NOT_FOUND', NOT_FOUND, 404)
    }
    return new NextResponse(undefined, { status: 204 })
  },
)
