import type { ModalProps } from '../types'
import type { MealTime } from '@/utils/meal-schedule'

export type AddToPlanProps = Omit<ModalProps, 'onClose'> & {
  /** The recipe to plan, which the user has saved. */
  recipe: { id: number; title: string; tags: string[] }
  /** Called with the meal it was added to. */
  onAdded?: (time: MealTime) => void
}
