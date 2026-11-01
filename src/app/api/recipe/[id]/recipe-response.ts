import { errorResponse } from '@/lib/auth-handlers'

/** For a recipe that isn't there, or isn't the person's to see or change. */
export const recipeNotFound = () =>
  errorResponse('NOT_FOUND', "That recipe doesn't exist.", 404)
