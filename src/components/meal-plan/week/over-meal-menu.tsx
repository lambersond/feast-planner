import { MealActionsMenu } from '../meal-actions-menu'
import { mealKey } from '../utils/meals'
import { isMealOver, mealName } from '@/utils/meal-schedule'
import type { OverMealMenuProps } from './types'

/**
 * A meal that's over with a dish not marked cooked gets a More menu, as on
 * the meal plan, to mark those dishes cooked or take one off the plan. A
 * dish cooked already is part of what was had, so it stays.
 */
export function OverMealMenu({
  time,
  dishes,
  now,
  cooking,
  className,
  ...actions
}: Readonly<OverMealMenuProps>) {
  const toCook = dishes.filter(dish => !dish.cookedOn)
  if (!isMealOver(time, now) || toCook.length === 0) return

  return (
    <MealActionsMenu
      {...actions}
      group={{ ...time, meals: toCook }}
      when={mealName(time, now)}
      over
      cooking={cooking.has(mealKey(time))}
      className={className}
    />
  )
}
