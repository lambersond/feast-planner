import { NextResponse } from 'next/server'
import { errorResponse } from '@/lib/auth-handlers'
import { recipeService } from '@/server/recipe'
import type { ImportResult } from '@/server/recipe-import'

/**
 * The draft an import made, for the person to review, warning them when
 * they already saved the recipe.
 */
export async function importResponse(userId: number, result: ImportResult) {
  if (!result.ok) {
    // For a page that couldn't be fetched, so the importer can offer to
    // save it from the browser instead
    return errorResponse(result.error, result.message, 422, {
      browserMayReach: result.browserMayReach,
    })
  }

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
