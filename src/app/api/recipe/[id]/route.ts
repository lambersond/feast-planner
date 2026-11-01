import { type NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { z } from 'zod'
import { recipeNotFound, refusalStatus } from './recipe-response'
import { done } from '@/app/api/responses'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { recipeSchema } from '@/schemas/recipe-schema'
import { recipeService } from '@/server/recipe'
import { parseId } from '@/utils/parse-id'
import type { IdContext } from '@/app/api/types'

// Public recipes can be read without signing in
export async function GET(req: NextRequest, { params }: IdContext) {
  const { id: rawId } = await params
  const id = parseId(rawId)
  if (!id) return recipeNotFound()

  const token = await getToken({ req })
  const recipe = await recipeService.getRecipe(id, token?.id)

  return recipe ? NextResponse.json(recipe) : recipeNotFound()
}

export const PUT = withUser<IdContext>(async (req, { params }, user) => {
  const { id: rawId } = await params
  const id = parseId(rawId)
  if (!id) return recipeNotFound()

  const parsed = recipeSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse('INVALID_RECIPE', z.prettifyError(parsed.error), 400)
  }

  const result = await recipeService.updateRecipe(user.id, id, parsed.data)
  if ('error' in result) {
    return NextResponse.json(result, { status: refusalStatus(result, 409) })
  }

  return NextResponse.json(result)
})

export const DELETE = withUser<IdContext>(async (_req, { params }, user) => {
  const { id: rawId } = await params
  const id = parseId(rawId)
  if (!id) return recipeNotFound()

  const refused = await recipeService.deleteRecipe(user.id, id)
  if (refused) {
    return NextResponse.json(refused, { status: refusalStatus(refused, 409) })
  }

  return done()
})
