import { type NextRequest, NextResponse } from 'next/server'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { importRequestSchema } from '@/schemas/recipe-schema'
import { recipeService } from '@/server/recipe'
import { importRecipeFor } from '@/server/recipe-import'

// A Pinterest pin means two page fetches, each allowed up to 10 seconds, and
// AI can take up to 25 more to read a page
export const maxDuration = 60

export const POST = withUser(async (req: NextRequest, _context, user) => {
  const parsed = importRequestSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse('INVALID_URL', parsed.error.issues[0].message, 400)
  }

  const result = await importRecipeFor(user.id, parsed.data.url)
  if (!result.ok) return errorResponse(result.error, result.message, 422)

  const saved = await recipeService.findSavedFromSource(
    user.id,
    result.recipe.sourceUrl,
  )
  const warnings = saved
    ? [
        `You already saved this recipe as “${saved.title}”. Saving it again adds a second copy.`,
        ...result.warnings,
      ]
    : result.warnings

  return NextResponse.json({
    recipe: result.recipe,
    warnings,
    found: result.found,
  })
})
