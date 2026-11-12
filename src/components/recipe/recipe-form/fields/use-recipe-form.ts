import { useFormContext } from 'react-hook-form'
import type { RecipeFormMethods } from '../types'
import type { RecipeData, RecipeFormInput } from '@/schemas/recipe-schema'

/** The recipe form the field is in. */
export function useRecipeForm(): RecipeFormMethods {
  return useFormContext<RecipeFormInput, unknown, RecipeData>()
}
