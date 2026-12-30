import { type NextRequest, NextResponse } from 'next/server'
import { recipeNotFound } from '../recipe-response'
import { fromElsewhere } from '@/app/api/responses'
import { SWAP_IDEA_LIMITS as LIMITS } from '@/constants'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { swapIdeasRequestSchema } from '@/schemas/swap-ideas-schema'
import { recipeService } from '@/server/recipe'
import { type SwapIdeasErrorCode, swapIdeasService } from '@/server/swap-ideas'
import { parseId } from '@/utils/parse-id'
import type { IdContext } from '@/app/api/types'

// AI can take up to 20 seconds to give swap ideas (TIMEOUT_MS), its one
// retry included, as the SDK counts a number timeout for the whole call.
// The rest is room to read the recipe and count the ask, and to say so when
// AI runs out of time
export const maxDuration = 60

const STATUS: Record<SwapIdeasErrorCode, number> = {
  CHANGED: 409,
  AI_LIMIT: 429,
  AI_FAILED: 502,
  AI_UNAVAILABLE: 503,
}

/**
 * Swap ideas from AI for a recipe the person can see, healthier or other
 * options, for one of its first lines or the whole recipe. The recipe is
 * read here, by its id: nothing the person types is sent to AI, and the
 * names of the lines the page sends are only compared with its own.
 */
export const POST = withUser<IdContext>(
  async (req: NextRequest, { params }, user) => {
    // Each new ask costs Feast Planner, so another site can't make one
    const elsewhere = fromElsewhere(
      req,
      'Swap ideas can only be asked for from Feast Planner.',
    )
    if (elsewhere) return elsewhere

    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) return recipeNotFound()

    const parsed = swapIdeasRequestSchema.safeParse(await readJson(req))
    if (!parsed.success) {
      return errorResponse(
        'INVALID_ASK',
        `Swap ideas can be asked for the whole recipe or one of its first ${LIMITS.lines} ingredients.`,
        400,
      )
    }

    const recipe = await recipeService.getRecipe(id, user.id)
    if (!recipe) return recipeNotFound()

    const result = await swapIdeasService.swapIdeasFor(
      user.id,
      recipe,
      parsed.data,
    )
    if ('error' in result) {
      return errorResponse(result.error, result.message, STATUS[result.error])
    }
    return NextResponse.json({ ideas: result.ideas, cut: result.cut })
  },
)
