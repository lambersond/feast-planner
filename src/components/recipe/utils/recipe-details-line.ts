import { formatMinutes, totalMinutes } from '@/utils/format-minutes'
import type { RecipeSummary } from '@/schemas/types'

/**
 * A recipe's details on one line, such as "45 min · Dinner · Soup": how long
 * it takes, then its first three tags. Empty with neither.
 */
export function detailsOf(
  recipe: Pick<RecipeSummary, 'prepTime' | 'cookTime' | 'totalTime' | 'tags'>,
) {
  const time = formatMinutes(totalMinutes(recipe))
  return [time, ...recipe.tags.slice(0, 3)].filter(Boolean).join(' · ')
}
