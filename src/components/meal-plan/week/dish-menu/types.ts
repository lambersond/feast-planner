import type { UpcomingMeal } from '@/utils/types'

/** Where a pointer is, in the page. */
export type Point = { x: number; y: number }

/** A finger or pen held down on a dish, which may open its menu. */
export type Press = Point & {
  pointerId: number
  /** Stops it opening the menu. */
  cancel: VoidFunction
}

export type DishMenuGestureOptions = {
  /**
   * While true, as when the dish is being moved, the menu stays shut, though
   * a long press still keeps its click from opening the recipe.
   */
  busy: boolean
  /** Hears the menu open. */
  onOpen?: VoidFunction
}

export type DishMenuProps = {
  /** A dish not marked cooked. */
  dish: UpcomingMeal
  /** What the menu's heading calls it, such as "Chili · Dinner tonight". */
  heading: string
  /** Whether it's being moved or taken off the plan right now. */
  busy: boolean
  /** The classes of its link, as the meal's list styles it. */
  className: string
  onMove: (dish: UpcomingMeal) => void
  onRemove: (dish: UpcomingMeal) => void
}

export type DishMenuItemsProps = Pick<DishMenuProps, 'heading'> & {
  onMove: VoidFunction
  onRemove: VoidFunction
}
