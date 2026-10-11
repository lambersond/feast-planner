import type { ModalProps } from '../types'
import type { MealTime } from '@/utils/meal-schedule'

/** The meal to add a dish to. */
export type AddDishProps = Omit<ModalProps, 'onClose'> & MealTime
