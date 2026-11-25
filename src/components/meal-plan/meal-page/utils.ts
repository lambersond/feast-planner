import { dateLabel } from '@/utils/meal-schedule'
import type { DishAfter, InRow, RowEdges, ScrolledRow } from './types'
import type { MealPageDish } from '@/schemas/types'

/**
 * What a meal's page says under its heading: its day, how many dishes it
 * has, and when it's the person's own plan while they're in a household,
 * that it's theirs alone, such as "Wed, Nov 25 · 3 dishes · Just you".
 */
export function mealDetails(date: string, count: number, justYou: boolean) {
  const dishes = `${count} ${count === 1 ? 'dish' : 'dishes'}`
  return [dateLabel(date), dishes, ...(justYou ? ['Just you'] : [])].join(' · ')
}

/**
 * The dish of a meal's to show, by its id: the main dish, listed first,
 * when it's none of them.
 */
export const chosenOf = (dishes: readonly MealPageDish[], id?: number) =>
  dishes.find(dish => dish.id === id) ?? dishes[0]

/**
 * The dish after one of a meal's, in the order they're listed, and back to
 * the first after the last. None for a meal of one dish.
 */
export function dishAfter(
  dishes: readonly MealPageDish[],
  id: number,
): DishAfter | undefined {
  if (dishes.length < 2) return
  const next = dishes.findIndex(dish => dish.id === id) + 1
  const first = next === dishes.length
  return { dish: dishes[first ? 0 : next], first }
}

/**
 * Where to scroll a row sideways to so `item` in it is in view, `margin`
 * clear of its ends, as far as the row goes. None when it's in view already.
 */
export function scrollToShow(item: InRow, row: ScrolledRow, margin = 16) {
  const start = item.offsetLeft - margin
  const end = item.offsetLeft + item.offsetWidth + margin
  let left = row.scrollLeft
  if (start < left) left = start
  else if (end > left + row.clientWidth) left = end - row.clientWidth
  left = Math.min(Math.max(left, 0), row.scrollWidth - row.clientWidth)
  return left === row.scrollLeft ? undefined : left
}

/** Which ends of a row scrolled sideways have more of it past them, if any. */
export function edgesWithMore({
  scrollLeft,
  clientWidth,
  scrollWidth,
}: ScrolledRow): RowEdges | undefined {
  // A pixel's leeway, as browsers scroll by fractions of one
  const before = scrollLeft > 1
  const after = scrollLeft + clientWidth < scrollWidth - 1
  if (before && after) return 'both'
  if (before) return 'start'
  if (after) return 'end'
}

/** The address of the page `href` showing the dish `id`, as its own says. */
export function withDish(href: string, id: number) {
  const url = new URL(href)
  url.searchParams.set('dish', String(id))
  return url.href
}
