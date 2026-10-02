import type { Recipe } from '@prisma/client'

export type RecipeFormProps = {
  recipe?: Partial<Recipe>
  onSubmit?: VoidFunction
  onClose?: VoidFunction
}
