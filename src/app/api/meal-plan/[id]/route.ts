import { type NextRequest } from 'next/server'
import { requestedPlan, scopeIn } from '@/app/api/requested-plan'
import { done } from '@/app/api/responses'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { mealPlanService } from '@/server/meal-plan'
import { parseId } from '@/utils/parse-id'
import type { IdContext } from '@/app/api/types'

const NOT_FOUND = 'That meal isn’t on your plan.'

/** Takes a meal off the plan the body names, the household's unless it says. */
export const DELETE = withUser<IdContext>(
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
    return done()
  },
)
