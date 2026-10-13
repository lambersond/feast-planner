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

/**
 * How many recipes have each tag, the most used first, then A to Z, such
 * as for the counts on tag buttons.
 */
export function tagCounts(recipes: Tagged[]): { tag: string; count: number }[] {
  const uses = new Map<string, number>()
  for (const recipe of recipes) {
    for (const tag of new Set(recipe.tags)) {
      uses.set(tag, (uses.get(tag) ?? 0) + 1)
    }
  }
  return [...uses.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .toSorted((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}

/** Every tag on the recipes, the most used first, then A to Z. */
export function tagsByUse(recipes: Tagged[]): string[] {
  return tagCounts(recipes).map(({ tag }) => tag)
}

/** How likely a recipe is to be picked, against 1 for one not had lately. */
export type Weigh<T> = (candidate: T) => number

const evenly = () => 1

/** Days until a recipe someone had is as likely to be picked as any other. */
export const FRESH_AFTER_DAYS = 28

// Still possible, for when nothing else is left to pick
const LEAST_LIKELY = 0.02

/**
 * How likely a recipe is to be picked, by how many days ago it was last had
 * or is planned for: hardly at all at first, a quarter as likely after two
 * weeks, then as likely as any other after four. Undefined is never had.
 */
export function varietyWeight(daysSince?: number) {
  if (daysSince === undefined) return 1
  const fresh = (Math.max(0, daysSince) / FRESH_AFTER_DAYS) ** 2
  return Math.min(1, Math.max(LEAST_LIKELY, fresh))
}

/**
 * Up to `count` different candidates at random, each as likely to be picked
 * as its weight says: weighted 1, twice as likely as one weighted 0.5.
 */
function weightedPicks<T>(candidates: T[], count: number, weigh: Weigh<T>) {
  // Each gets a random rank skewed by its weight; the highest ranks win
  return candidates
    .map(candidate => ({
      candidate,
      rank: Math.random() ** (1 / weigh(candidate)),
    }))
    .toSorted((a, b) => b.rank - a.rank)
    .slice(0, Math.max(0, Math.floor(count)))
    .map(({ candidate }) => candidate)
}

/**
 * Picks up to `count` different recipes at random, favoring the ones
 * `weigh` gives more weight, such as ones not had lately.
 */
export function pickMeals<T>(
  candidates: T[],
  count: number,
  weigh: Weigh<T> = evenly,
): T[] {
  return weightedPicks(candidates, count, weigh)
}

/**
 * Swaps the meal at `index` for a random candidate that isn't already in the
 * plan, favoring the ones `weigh` gives more weight. Returns the plan
 * unchanged when there's nothing left to swap in.
 */
export function swapMeal<T extends { id: number }>(
  plan: T[],
  index: number,
  candidates: T[],
  weigh: Weigh<T> = evenly,
): T[] {
  const planned = new Set(plan.map(meal => meal.id))
  const [replacement] = weightedPicks(
    candidates.filter(recipe => !planned.has(recipe.id)),
    1,
    weigh,
  )
  return replacement ? plan.with(index, replacement) : plan
}
