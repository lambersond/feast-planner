import type { Recipe } from '@/generated/prisma/browser'

export type RecipeCardProps = {
  recipe: Recipe
  readonly?: boolean
}
