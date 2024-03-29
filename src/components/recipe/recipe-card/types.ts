import type { Recipe } from '@prisma/client'
import type { MouseEventHandler } from 'react'

export type RecipeCardProps = {
  recipe: Recipe
  onEdit?: MouseEventHandler<HTMLButtonElement>
  readonly?: boolean
}
