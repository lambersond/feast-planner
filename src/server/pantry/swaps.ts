import { pantryMatch } from './pantry'
import { linesByMatch, offersOf, recipeNeeds } from './recipe-needs'
import { matchKey } from '@/server/shopping-list'
import type { KeptSwap, RecipeLine, SwapFailure, SwapTarget } from './types'
import type { YourSwapsView } from '@/schemas/types'

// What the kitchen uses instead of each need, by the need's match made
// again from the one kept, as the pantry makes its matches on every read.
// One kept per need; were there two, the first
function useByMatch(kept: readonly KeptSwap[]) {
  const uses = new Map<string, string>()
  for (const { insteadOf, use } of kept) {
    const match = matchKey(insteadOf)
    if (!uses.has(match)) uses.set(match, use)
  }
  return uses
}

// Each line's kept swaps, by its place: one for each need it gives that has
// one, naming the need on a line that gives more than one, as "salt and
// pepper" does
function swapsByLine(
  matchesOf: Set<string>[],
  names: Map<string, string>,
  uses: Map<string, string>,
) {
  return matchesOf.map(matches => {
    const needs = [...matches].filter(match => names.has(match))
    return needs.flatMap(match => {
      const use = uses.get(match)
      if (!use) return []
      return [needs.length > 1 ? { use, for: names.get(match) } : { use }]
    })
  })
}

/**
 * The swaps a kitchen keeps for a recipe of these lines, as its pages show
 * them: each thing it needs, once, in the recipe's order, by the first line
 * it's on, with what's kept for it; under each line, what's kept for the
 * needs it gives; and what's kept for needs the recipe no longer has, by
 * the name the need had then. A kept swap pairs with a need by its match.
 */
export function yourSwapsView(
  lines: RecipeLine[],
  kept: readonly KeptSwap[],
  household: boolean,
): YourSwapsView {
  const { byMatch, matchesOf } = linesByMatch(lines)
  const firstLine = (match: string) =>
    Math.min(...(byMatch.get(match)?.lines ?? []))
  const uses = useByMatch(kept)
  const needs = recipeNeeds(lines)
    .toSorted((a, b) => firstLine(a.match) - firstLine(b.match))
    .map(({ match, name }) => {
      const use = uses.get(match)
      return use ? { match, name, use } : { match, name }
    })
  const names = new Map(needs.map(({ match, name }) => [match, name]))

  return {
    household,
    needs,
    byLine: swapsByLine(matchesOf, names, uses),
    gone: kept
      .filter(({ insteadOf }) => !names.has(matchKey(insteadOf)))
      .map(({ name, use }) => ({ name, use })),
  }
}

/**
 * What's wrong with keeping `use` in place of the need whose match is
 * `insteadOf`, if anything: it says nothing of what a thing is, as "Fresh",
 * so it could never count, or it's what the recipe uses already, as
 * "full-fat sour cream" is sour cream.
 */
export function swapProblem(
  use: string,
  insteadOf: string,
): Extract<SwapFailure['error'], 'NOT_A_FOOD' | 'SAME_AS_RECIPE'> | undefined {
  const match = pantryMatch(use)
  if (match === '') return 'NOT_A_FOOD'
  if (match === insteadOf) return 'SAME_AS_RECIPE'
}

/**
 * Each line of a recipe as a swap for it is judged, by its place: the
 * matches it gives as the recipe's needs count it, and its name's pantry
 * match, once each; its need, when it gives exactly one that's counted, so
 * not an optional line, water, or a "salt and pepper" line, which gives
 * two; and the matches of the swaps the recipe offers on it, matched as
 * the line is.
 */
export function swapTargets(lines: RecipeLine[]): SwapTarget[] {
  const { matchesOf } = linesByMatch(lines)
  const offers = offersOf(lines, matchesOf)
  const needs = new Set(recipeNeeds(lines).map(({ match }) => match))
  return lines.map((line, place) => {
    const given = [...matchesOf[place]]
    const need = given.length === 1 && needs.has(given[0]) ? given[0] : ''
    return {
      matches: [...new Set([...given, pantryMatch(line.name)])].filter(Boolean),
      ...(need ? { need } : {}),
      offered: offers[place].filter(Boolean),
    }
  })
}
