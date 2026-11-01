import { NextResponse } from 'next/server'
import { z } from 'zod'
import { recipeNotFound } from '../recipe-response'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { recipePhotoRequestSchema } from '@/schemas/recipe-schema'
import { recipeService } from '@/server/recipe'
import { parseId } from '@/utils/parse-id'
import type { IdContext } from '@/app/api/types'

/**
 * Puts a photo just added on the author's recipe, from the recipe's page,
 * so the page needn't send the whole recipe to change its photo.
 */
export const PUT = withUser<IdContext>(async (req, { params }, user) => {
  const { id: rawId } = await params
  const id = parseId(rawId)
  if (!id) return recipeNotFound()

  const parsed = recipePhotoRequestSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse('INVALID_PHOTO', z.prettifyError(parsed.error), 400)
  }

  const result = await recipeService.setRecipePhoto(
    user.id,
    id,
    parsed.data.url,
  )
  if ('error' in result) {
    const status = result.error === 'NOT_FOUND' ? 404 : 422
    return NextResponse.json(result, { status })
  }

  return NextResponse.json(result)
})
