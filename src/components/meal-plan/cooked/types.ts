import type { PlanScopeName } from '@/schemas/household-schema'
import type { CookedMeal, RecipeSummary } from '@/schemas/types'

export type Loaded = {
  /** The plan asked for, and the household changes counted then, as `loadKey` has them. */
  key: string
} & (
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ready'
      meals: CookedMeal[]
      /** The plan they're from, which the earlier ones come from too. */
      scope: PlanScopeName
      /** The first day loaded. */
      since: string
      /** Whether anything was cooked before it. */
      earlier: boolean
    }
)

export type CookedDish = CookedMeal & {
  cookedOn: string
  /**
   * Its recipe, while it's in the library. One that whoever it came from
   * took with them on leaving the household is out of sight, so the meal
   * shows by the name the plan kept.
   */
  recipe?: RecipeSummary
}

/** Opens the chooser for when to have a recipe again. */
export type PlanAgain = (recipe: RecipeSummary) => void

export type DishRowProps = {
  dish: CookedDish
  onPlan: PlanAgain
}

export type CookedDayProps = {
  date: string
  dishes: CookedDish[]
  now: Date
  onPlan: PlanAgain
}
