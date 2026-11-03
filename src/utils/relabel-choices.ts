import { normalizeTag, relabel } from '@/utils/tags'
import type { RelabelData } from '@/schemas/recipe-schema'
import type { TagFilter } from '@/utils/types'

// The list with each of `from` changed to `to`, or dropped without one, but
// those `kept`, which recipes the person can't edit still have: they stay,
// with `to` beside them when `widen`, for the recipes that did change. The
// list comes back as it was when that changes nothing.
function follow(
  list: string[],
  { from, to }: RelabelData,
  kept: string[],
  widen: boolean,
) {
  const gone = from.filter(label => !kept.includes(label))
  const relabeled = relabel(list, gone, to)
  if (!widen || to === undefined || !list.some(tag => kept.includes(tag))) {
    return relabeled
  }
  const label = normalizeTag(to)
  return relabeled.includes(label) ? relabeled : [...relabeled, label]
}

/**
 * The planner's chosen and skipped tags once the recipes' labels in `from`
 * are changed to `to`, or removed without one, each once, so they pick and
 * skip the same recipes. Labels some recipes keep, named in `kept`, stay,
 * with `to` beside them, except among chosen tags that must all match,
 * which no recipe would then have. Skipping wins, as it does when picking,
 * so a tag that ends up in both lists is only skipped. Lists that don't
 * change come back as they were.
 */
export function relabelChoices(
  { tags, match, exclude }: Required<TagFilter>,
  change: RelabelData,
  kept: string[],
) {
  const skipped = follow(exclude, change, kept, true)
  const chosen = follow(tags, change, kept, match === 'any')
  return {
    tags: chosen.some(tag => skipped.includes(tag))
      ? chosen.filter(tag => !skipped.includes(tag))
      : chosen,
    exclude: skipped,
  }
}
