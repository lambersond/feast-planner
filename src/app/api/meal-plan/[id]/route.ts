import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requestedPlan, scopeIn } from '@/app/api/requested-plan'
import { done, fromElsewhere } from '@/app/api/responses'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { moveMealSchema } from '@/schemas/meal-plan-schema'
import { mealPlanService } from '@/server/meal-plan'
import { parseId } from '@/utils/parse-id'
import type { IdContext } from '@/app/api/types'

const NOT_FOUND = 'That meal isn’t on your plan.'

/**
 * Moves a meal that hasn't been cooked to another meal of a day, on the
 * plan the body names, the household's unless it says. Nobody is told.
 * Answers with the meal as moved, or 409 when the plan has its recipe for
 * that meal already.
 */
export const PATCH = withUser<IdContext>(
  async (req: NextRequest, { params }, user) => {
    const elsewhere = fromElsewhere(req)
    if (elsewhere) return elsewhere

    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) return errorResponse('NOT_FOUND', NOT_FOUND, 404)
    const body = await readJson(req)
    const parsed = moveMealSchema.safeParse(body)
    if (!parsed.success) {
      return errorResponse('INVALID_MEAL', z.prettifyError(parsed.error), 400)
    }
    const scope = await requestedPlan(user.id, scopeIn(body))
    if (scope instanceof Response) return scope

    const moved = await mealPlanService.moveMeal(scope, id, parsed.data)
    if ('error' in moved) {
      const status = moved.error === 'ALREADY_PLANNED' ? 409 : 404
      return NextResponse.json(moved, { status })
    }
    return NextResponse.json({ meal: moved, scope: scope.name })
  },
)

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
