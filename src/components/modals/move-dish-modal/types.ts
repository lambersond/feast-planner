import type { ModalProps } from '../types'
import type { MealTime, UpcomingMeal } from '@/utils/types'

export type MoveDishProps = Omit<ModalProps, 'onClose'> & {
  /** A dish not marked cooked, with its recipe and the meal it's planned for. */
  dish: UpcomingMeal
  /** Moves it to the meal chosen, failing as the plan does. */
  onMove: (to: MealTime) => Promise<void>
  /** Called with the meal it moved to, as the dialog closes. */
  onMoved: (to: MealTime) => void
}
