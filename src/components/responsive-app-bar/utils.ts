import type { AppBarItem, Page } from './sections/types'
import type { MealPageFrom } from '@/utils/types'

// Pages that belong under a tab, though the tab doesn't lead to them, as
// the pantry, which the shopping list leads to
const WITHIN: Partial<Record<Page, string>> = {
  'my-recipes': '/recipes/',
  'shopping-list': '/pantry',
}

// A meal's page belongs under the tab it was opened from
const MEAL_PAGES = '/meals/'
const OPENED_FROM: Record<MealPageFrom, Page> = {
  plan: 'meal-plan',
  week: 'week',
}

/**
 * Whether a tab is the page shown, or the one the page shown belongs under,
 * as `aria-current` says it: for a meal's page, the one its address says
 * it was opened `from`, once that's read.
 */
export function currentFor(
  { key, href }: AppBarItem<Page>,
  path: string,
  from?: MealPageFrom,
) {
  if (path === href) return 'page'
  if (WITHIN[key] && path.startsWith(WITHIN[key])) return 'true'
  if (from && path.startsWith(MEAL_PAGES) && OPENED_FROM[from] === key) {
    return 'true'
  }
}
