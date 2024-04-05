import type { ModalProps } from '../types'
import type { Recipe } from '@prisma/client'

export interface RecipeModalProps extends Omit<ModalProps, 'onClose'> {
  recipe?: Recipe
}
