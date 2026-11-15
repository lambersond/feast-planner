import type { MealSlot } from '@/constants'
import type { MealTime } from '@/utils/types'

export type MealTimeFieldsProps = {
  /** The meal chosen. */
  time: MealTime
  /** The days to choose from, in order. */
  days: string[]
  /** The meals of the day chosen to choose from, breakfast first. */
  slots: readonly MealSlot[]
  now: Date
  /** Chooses another day or meal. */
  onChange: (change: Partial<MealTime>) => void
}
