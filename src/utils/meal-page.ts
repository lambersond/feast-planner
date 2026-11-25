import { parseId } from './parse-id'
import type { MealPageFrom, MealPageLink, MealTime } from './types'
import type { PlannedMeal } from '@/schemas/types'

/**
 * A meal's page, which shows its dishes one at a time, such as
 * "/meals/2026-11-25/dinner?plan=me&dish=12&from=week": of the household's
 * plan unless `scope` is the person's own, opened on the dish `dish`, or the
 * meal's main dish without one, and linking back to `from`.
 */
export function mealPageHref(
  { date, slot }: MealTime,
  { scope, dish, from }: MealPageLink = {},
) {
  const query = new URLSearchParams()
  if (scope === 'me') query.set('plan', 'me')
  if (dish !== undefined) query.set('dish', String(dish))
  if (from) query.set('from', from)
  const search = query.toString()
  return `/meals/${date}/${slot}${search ? `?${search}` : ''}`
}

/**
 * Where a dish of a meal of `count` dishes links: the meal's page, on the
 * dish, when there's more than one, or else its recipe.
 */
export const dishHref = (
  dish: PlannedMeal,
  count: number,
  link: Omit<MealPageLink, 'dish'>,
) =>
  count > 1
    ? mealPageHref(dish, { ...link, dish: dish.id })
    : `/recipes/${dish.recipeId}`

/**
 * The dish a meal's page opens on, as its address names it by its id, or
 * nothing when it names none, or something that isn't an id.
 */
export const dishIn = (dish: string | null | undefined) =>
  dish ? parseId(dish) : undefined

/**
 * The page a meal's page links back to, as its address names it: the meal
 * plan, or else the Week page.
 */
export const backTo = (from: string | null | undefined): MealPageFrom =>
  from === 'plan' ? 'plan' : 'week'
