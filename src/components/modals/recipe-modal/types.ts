import type { ModalProps } from '../types'
import type { Recipe } from '@/generated/prisma/browser'

export interface RecipeModalProps extends Omit<ModalProps, 'onClose'> {
  recipe?: Recipe
}
