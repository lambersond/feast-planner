import type { PrivateReason } from './types'

/**
 * Whether a recipe's source link is to a page on a site, so saving the
 * recipe with it marks the recipe imported.
 */
export function isSiteLink(url = '') {
  try {
    const { protocol } = new URL(url.trim())
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Why a recipe can't be public, if it can't: it's a copy someone shared
 * with the person, who it says shared it, or it was imported from a site,
 * as it was marked when it was saved, or as the link it's being saved with
 * says. Nobody can claim someone else's recipe, or a site's, as their own.
 * A copy is named for being shared first, as whoever has it didn't import it.
 */
export function privateReason(recipe: {
  imported?: boolean
  sourceUrl?: string
  sharedBy?: string
}): PrivateReason | undefined {
  if (recipe.sharedBy) return 'shared'
  if (recipe.imported || isSiteLink(recipe.sourceUrl)) return 'imported'
}
