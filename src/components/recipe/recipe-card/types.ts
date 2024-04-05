import type { Recipe } from '@prisma/client'

export type RecipeCardProps = {
  recipe: Recipe
  readonly?: boolean
}
