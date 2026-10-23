import { NextResponse } from 'next/server'
import { z } from 'zod'
import { RECIPE_LIMITS } from '@/constants'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { recipeService } from '@/server/recipe'
import { parseId } from '@/utils/parse-id'

type Context = { params: Promise<{ id: string }> }

// The address POST /api/recipe/photo gave the photo
const photoSchema = z.object({
  url: z.string().trim().min(1).max(RECIPE_LIMITS.url),
})

const notFound = () =>
  errorResponse('NOT_FOUND', "That recipe doesn't exist.", 404)

/**
 * Puts a photo just added on the author's recipe, from the recipe's page,
 * so the page needn't send the whole recipe to change its photo.
 */
export const PUT = withUser<Context>(async (req, { params }, user) => {
  const { id: rawId } = await params
  const id = parseId(rawId)
  if (!id) return notFound()

  const parsed = photoSchema.safeParse(await readJson(req))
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
