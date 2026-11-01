import { type NextRequest, NextResponse } from 'next/server'
import { recipeNotFound } from '../recipe-response'
import { done, fromElsewhere } from '@/app/api/responses'
import { shareRefused } from '@/app/api/share-response'
import { withUser } from '@/lib/auth-handlers'
import { recipeShareService } from '@/server/recipe-share'
import { parseId } from '@/utils/parse-id'
import type { IdContext } from '@/app/api/types'

/**
 * Gives the person's link to share a copy of a recipe: the one that still
 * works, or a new one, keeping the recipe as it is now.
 */
export const POST = withUser<IdContext>(
  async (req: NextRequest, { params }, user) => {
    const elsewhere = fromElsewhere(req)
    if (elsewhere) return elsewhere

    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) return recipeNotFound()

    const result = await recipeShareService.shareRecipe(user.id, id)
    if ('error' in result) return shareRefused(result)
    return NextResponse.json(result)
  },
)

/** Stops the person's link to a recipe working, straight away. */
export const DELETE = withUser<IdContext>(
  async (req: NextRequest, { params }, user) => {
    const elsewhere = fromElsewhere(req)
    if (elsewhere) return elsewhere

    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) return recipeNotFound()

    await recipeShareService.stopSharing(user.id, id)
    return done()
  },
)
