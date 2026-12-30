import { type NextRequest, NextResponse } from 'next/server'
import { recipeNotFound } from '../recipe-response'
import { done, fromElsewhere } from '@/app/api/responses'
import { PANTRY_LIMITS as LIMITS } from '@/constants'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { saveSwapsSchema } from '@/schemas/pantry-schema'
import { planScopeFor } from '@/server/household/plan-scope'
import { swapService } from '@/server/pantry'
import { recipeService } from '@/server/recipe'
import { parseId } from '@/utils/parse-id'
import type { IdContext } from '@/app/api/types'

/**
 * Replaces the swaps the person's kitchen keeps for a recipe they can see,
 * their household's while they're in one, with the set sent: for each
 * thing it needs, by its match, what they use instead. An empty set
 * removes them all. A clash when the recipe no longer needs one of them;
 * refused when one isn't a food or is what the recipe uses, naming its
 * need, or when the kitchen would keep more than it can.
 */
export const PUT = withUser<IdContext>(
  async (req: NextRequest, { params }, user) => {
    const elsewhere = fromElsewhere(req)
    if (elsewhere) return elsewhere

    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) return recipeNotFound()

    const parsed = saveSwapsSchema.safeParse(await readJson(req))
    if (!parsed.success) {
      return errorResponse(
        'INVALID_SWAPS',
        `Write each swap in up to ${LIMITS.length} characters.`,
        400,
      )
    }

    const [recipe, scope] = await Promise.all([
      recipeService.getRecipe(id, user.id),
      planScopeFor(user.id),
    ])
    if (!recipe) return recipeNotFound()

    const failure = await swapService.saveSwaps(
      scope,
      recipe,
      parsed.data.swaps,
    )
    if (failure) {
      const status = failure.error === 'CHANGED' ? 409 : 422
      return NextResponse.json(failure, { status })
    }
    return done()
  },
)
