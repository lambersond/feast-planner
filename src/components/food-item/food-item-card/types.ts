import type { FoodItem } from '@prisma/client'
import type { MouseEventHandler } from 'react'

export type FoodItemCardProps = {
  foodItem: FoodItem
  onEdit?: MouseEventHandler<HTMLButtonElement>
  readonly?: boolean
}
