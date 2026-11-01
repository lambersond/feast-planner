import type { ModalProps } from '../types'
import type { RecipeSummary } from '@/schemas/types'
import type { MealTime } from '@/utils/types'

/** The meal to add a dish to. */
export type AddDishProps = Omit<ModalProps, 'onClose'> & MealTime

export type DishRowProps = {
  recipe: RecipeSummary
  /** Why it might seem a repeat, such as when it was last had. */
  note?: string
  /** Whether it was picked for them, so it stands out. */
  picked?: boolean
  adding: boolean
  disabled: boolean
  onAdd: VoidFunction
}
