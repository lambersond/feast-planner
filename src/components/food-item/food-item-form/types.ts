import type { FoodItem } from '@prisma/client'

export type FoodItemFormProps = {
  foodItem?: Partial<FoodItem>
  onSubmit?: VoidFunction
}
