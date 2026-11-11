import { TAGS_SHOWN } from '../constants'
import { tagsAToZ } from '@/utils/tags'
import type { MealPlanSettings } from '../types'

type TagLists = Pick<MealPlanSettings, 'tags' | 'exclude'>

const without = (tags: string[], tag: string) =>
  tags.filter(item => item !== tag)

/** The chosen and skipped tags that still exist on a recipe. */
export function tagsInUse({ tags, exclude }: TagLists, allTags: string[]) {
  // Tags since removed from every recipe no longer filter anything
  return {
    tags: tags.filter(tag => allTags.includes(tag)),
    exclude: exclude.filter(tag => allTags.includes(tag)),
  }
}

/**
 * The change to make as a tag is turned on or off in one list. A tag can be
 * in one list or the other, not both, so turning it on takes it out of the
 * other.
 */
export function toggleTag(
  lists: TagLists,
  list: keyof TagLists,
  tag: string,
): Partial<TagLists> {
  const other = list === 'tags' ? 'exclude' : 'tags'
  if (lists[list].includes(tag)) return { [list]: without(lists[list], tag) }
  return { [list]: [...lists[list], tag], [other]: without(lists[other], tag) }
}

// The tags with the words in them, A to Z, the ones that start with them
// first
export function findTags(tags: string[], words: string) {
  const matching = tagsAToZ(
    tags.filter(tag => tag.toLowerCase().includes(words)),
  )
  const starting = matching.filter(tag => tag.toLowerCase().startsWith(words))
  return [...starting, ...matching.filter(tag => !starting.includes(tag))]
}

/**
 * The tags to show in a group, A to Z: the ones found by a search when there
 * is one, or the most used (`allTags` has them first) unless all are asked
 * for. Chosen tags always stay in view, in their place, so choosing one
 * doesn't move it, or after the ones found.
 */
export function shownTags(
  allTags: string[],
  chosen: string[],
  { found, showAll }: { found?: string[]; showAll: boolean },
) {
  if (found) {
    return [...found, ...tagsAToZ(chosen.filter(tag => !found.includes(tag)))]
  }
  if (showAll) return tagsAToZ(allTags)
  return tagsAToZ(
    allTags.filter((tag, index) => index < TAGS_SHOWN || chosen.includes(tag)),
  )
}
