import { type NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { z } from 'zod'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { recipeSchema } from '@/schemas/recipe-schema'
import { recipeService } from '@/server/recipe'

type Context = { params: Promise<{ id: string }> }

function parseId(value: string) {
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : undefined
}

const notFound = () =>
  errorResponse('NOT_FOUND', "That recipe doesn't exist.", 404)

// Public recipes can be read without signing in
export async function GET(req: NextRequest, { params }: Context) {
  const { id: rawId } = await params
  const id = parseId(rawId)
  if (!id) return notFound()

  const token = await getToken({ req })
  const recipe = await recipeService.getRecipe(id, token?.id)

  return recipe ? NextResponse.json(recipe) : notFound()
}

export const PUT = withUser<Context>(async (req, { params }, user) => {
  const { id: rawId } = await params
  const id = parseId(rawId)
  if (!id) return notFound()

  const parsed = recipeSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse('INVALID_RECIPE', z.prettifyError(parsed.error), 400)
  }

  const result = await recipeService.updateRecipe(user.id, id, parsed.data)
  if ('error' in result) {
    const status = result.error === 'NOT_FOUND' ? 404 : 409
    return NextResponse.json(result, { status })
  }

  return NextResponse.json(result)
})

export const DELETE = withUser<Context>(async (_req, { params }, user) => {
  const { id: rawId } = await params
  const id = parseId(rawId)
  if (!id || !(await recipeService.deleteRecipe(user.id, id))) {
    return notFound()
  }

  return new NextResponse(undefined, { status: 204 })
})
