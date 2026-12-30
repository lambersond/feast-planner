import 'server-only'
import { changePantry } from './pantry-repository'
import { recipeNeeds } from './recipe-needs'
import * as repository from './swap-repository'
import { swapProblem, yourSwapsView } from './swaps'
import { PANTRY_LIMITS as LIMITS } from '@/constants'
import { tidyItemName } from '@/utils/shopping-item-name'
import type { KeptSwap, SwapFailure, SwapsRecipe } from './types'
import type { PlanScope } from '../household/types'
import type { SwapToSave, YourSwapsView } from '@/schemas/types'

// What's said when a swap can't be kept, but for a kitchen's being full
const REFUSED = {
  CHANGED: 'This recipe has changed. Refresh the page, then try again.',
  NOT_A_FOOD: 'Write a food, like “ground turkey”.',
  SAME_AS_RECIPE: 'That’s what the recipe uses already.',
} as const

/**
 * The refusal for a save that would leave more swaps than a kitchen keeps,
 * by how many it keeps on other recipes: how many this one has room for,
 * or that it's kept the most there can be.
 */
function full(scope: PlanScope, others: number): SwapFailure {
  const household = scope.name === 'household'
  const room = LIMITS.swaps - others
  if (room > 0) {
    const who = household ? 'Your household has' : 'You have'
    return {
      error: 'FULL',
      message: `${who} room for ${room} ${room === 1 ? 'swap' : 'swaps'} on this recipe. Leave some boxes empty, or remove some from other recipes.`,
    }
  }
  const who = household ? 'Your household has' : 'You’ve'
  return {
    error: 'FULL',
    message: `${who} kept ${LIMITS.swaps} swaps, the most there can be. Remove some from other recipes to keep more.`,
  }
}

/**
 * The swaps a kitchen keeps for each of these recipes, as their pages show
 * them, by recipe id, in one read: for each that needs something, or that
 * it keeps swaps for, all gone once it needs nothing, so they can still be
 * removed. Nothing's read for no recipes.
 */
export async function viewsFor(
  scope: PlanScope,
  recipes: SwapsRecipe[],
): Promise<Map<number, YourSwapsView>> {
  if (recipes.length === 0) return new Map()

  const kept = await repository.findSwaps(
    scope,
    recipes.map(recipe => recipe.id),
  )
  const household = scope.name === 'household'
  return new Map(
    recipes.flatMap(recipe => {
      const view = yourSwapsView(
        recipe.ingredients,
        kept.filter(swap => swap.recipeId === recipe.id),
        household,
      )
      const shown = view.needs.length > 0 || view.gone.length > 0
      return shown ? [[recipe.id, view] as const] : []
    }),
  )
}

// The swaps to keep, one for each need, the last given for it, each with
// the need's name now and what's used tidied as pantry names are; or none
// when one is for a need the recipe no longer has
function toKeep(
  recipe: SwapsRecipe,
  swaps: SwapToSave[],
): KeptSwap[] | undefined {
  const names = new Map(
    recipeNeeds(recipe.ingredients).map(({ match, name }) => [match, name]),
  )
  const uses = new Map(swaps.map(({ insteadOf, use }) => [insteadOf, use]))
  const kept: KeptSwap[] = []
  for (const [insteadOf, use] of uses) {
    const name = names.get(insteadOf)
    if (name === undefined) return
    kept.push({ insteadOf, name, use: tidyItemName(use) })
  }
  return kept
}

// The refusal for the first swap that isn't a food or is what the recipe
// uses, naming its box
function refusalOf(kept: KeptSwap[]): SwapFailure | undefined {
  for (const { insteadOf, use } of kept) {
    const problem = swapProblem(use, insteadOf)
    if (problem) return { error: problem, message: REFUSED[problem], insteadOf }
  }
}

/**
 * Replaces the swaps a kitchen keeps for a recipe with these: for each
 * thing it needs now, by its match, what's used instead. None removes them
 * all, as do those for needs it no longer has. Each need's name is taken
 * from the recipe, never from what's sent. Keeps nothing when one is for a
 * need the recipe no longer has, isn't a food, or is what the recipe uses
 * already, or when the kitchen would keep more than it can. In turn with
 * other changes to its pantry, so saves sent at once can't both pass the
 * limit.
 */
export async function saveSwaps(
  scope: PlanScope,
  recipe: SwapsRecipe,
  swaps: SwapToSave[],
): Promise<SwapFailure | undefined> {
  const kept = toKeep(recipe, swaps)
  if (!kept) return { error: 'CHANGED', message: REFUSED.CHANGED }
  const refused = refusalOf(kept)
  if (refused) return refused

  return changePantry(scope, async db => {
    const others = await repository.countSwaps(scope, recipe.id, db)
    if (others + kept.length > LIMITS.swaps) return full(scope, others)
    await repository.replaceSwaps(scope, recipe.id, kept, db)
  })
}
