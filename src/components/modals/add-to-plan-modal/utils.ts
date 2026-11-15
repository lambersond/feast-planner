import { MEAL_SLOTS, type MealSlot } from '@/constants'

// The meal of the day a recipe's tags suggest, such as breakfast, or dinner
export function slotFor(tags: string[]): MealSlot {
  const own = new Set(tags.map(tag => tag.toLowerCase()))
  return MEAL_SLOTS.find(slot => own.has(slot)) ?? 'dinner'
}
