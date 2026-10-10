import { NextResponse } from 'next/server'
import { errorResponse } from '@/lib/auth-handlers'
import { recipeService } from '@/server/recipe'
import type { ImportResult } from '@/server/recipe-import'

/**
 * The draft an import made, for the person to review, warning them when
 * they already saved the recipe.
 */
export async function importResponse(userId: number, result: ImportResult) {
  if (!result.ok) return errorResponse(result.error, result.message, 422)

  const saved = await recipeService.findSavedFromSource(
    userId,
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
}
