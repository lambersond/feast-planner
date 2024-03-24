import type { ModalProps } from '../types'
import type { FoodItem } from '@prisma/client'

export interface FoodItemModalProps extends ModalProps {
  foodItem?: FoodItem
}
