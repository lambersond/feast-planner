import type { ModalProps } from '../types'
import type { Recipe } from '@prisma/client'

export interface RecipeModalProps extends ModalProps {
  recipe?: Recipe
}
