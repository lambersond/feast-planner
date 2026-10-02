import type { Recipe } from '@/generated/prisma/browser'

export type RecipeFormProps = {
  recipe?: Partial<Recipe>
  onSubmit?: VoidFunction
  onClose?: VoidFunction
}
