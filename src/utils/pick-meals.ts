import { selectNUnique } from './select-n-unique'

export type TagMatch = 'any' | 'all'

type Tagged = { tags?: string[] }

export type TagFilter = {
  /** Recipes need one of these tags, or all of them. None means any recipe. */
  tags: string[]
  match?: TagMatch
  /** Recipes with any of these tags are left out. */
  exclude?: string[]
}

/** The recipes that pass the tag filter. */
export function matchingRecipes<T extends Tagged>(
  recipes: T[],
  { tags, match = 'any', exclude = [] }: TagFilter,
): T[] {
  if (tags.length === 0 && exclude.length === 0) return recipes

  return recipes.filter(recipe => {
    const own = new Set(recipe.tags)
    if (exclude.some(tag => own.has(tag))) return false
    if (tags.length === 0) return true
    return match === 'all'
      ? tags.every(tag => own.has(tag))
      : tags.some(tag => own.has(tag))
  })
}

/** Every tag on the recipes, the most used first, then A to Z. */
export function tagsByUse(recipes: Tagged[]): string[] {
  const uses = new Map<string, number>()
  for (const recipe of recipes) {
    for (const tag of new Set(recipe.tags)) {
      uses.set(tag, (uses.get(tag) ?? 0) + 1)
    }
  }
  return [...uses.entries()]
    .toSorted(([a, aUses], [b, bUses]) => bUses - aUses || a.localeCompare(b))
    .map(([tag]) => tag)
}

/** Picks up to `count` different recipes at random. */
export function pickMeals<T>(candidates: T[], count: number): T[] {
  return selectNUnique(candidates, Math.max(0, Math.floor(count)))
}

/**
 * Swaps the meal at `index` for a random candidate that isn't already in the
 * plan. Returns the plan unchanged when there's nothing left to swap in.
 */
export function swapMeal<T extends { id: number }>(
  plan: T[],
  index: number,
  candidates: T[],
): T[] {
  const planned = new Set(plan.map(meal => meal.id))
  const [replacement] = selectNUnique(
    candidates.filter(recipe => !planned.has(recipe.id)),
    1,
  )
  return replacement ? plan.with(index, replacement) : plan
}
