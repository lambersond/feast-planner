import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { recipeSchema } from '@/schemas/recipe-schema'
import { recipeService } from '@/server/recipe'

export const POST = withUser(async (req: NextRequest, _context, user) => {
  const parsed = recipeSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse('INVALID_RECIPE', z.prettifyError(parsed.error), 400)
  }

  const result = await recipeService.createRecipe(user.id, parsed.data)
  if ('error' in result) return NextResponse.json(result, { status: 409 })

  return NextResponse.json(result, { status: 201 })
})
