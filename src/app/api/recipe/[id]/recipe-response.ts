import { errorResponse } from '@/lib/auth-handlers'
import type { RecipeFailure } from '@/server/recipe'

/** For a recipe that isn't there, or isn't the person's to see or change. */
export const recipeNotFound = () =>
  errorResponse('NOT_FOUND', "That recipe doesn't exist.", 404)

/**
 * The status a refusal to change a recipe answers with: 404 for one the
 * person can't see, 403 for one they can see but can't change that way,
 * and `otherwise` for the rest, such as what the change asks for.
 */
export function refusalStatus(failure: RecipeFailure, otherwise: number) {
  if (failure.error === 'NOT_FOUND') return 404
  if (failure.error === 'NOT_ALLOWED') return 403
  return otherwise
}
