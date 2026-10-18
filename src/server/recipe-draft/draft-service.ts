import 'server-only'
import * as repository from './draft-repository'
import { MAX_DRAFTS } from '@/constants'
import type { RecipeInput } from '@/schemas/recipe-schema'

/** A draft as lists show it. */
export type DraftSummary = {
  id: number
  title: string
  sourceUrl: string
  sourceName: string
  warnings: string[]
  updatedAt: string
}

/** A draft as the recipe form opens it, like any import. */
export type DraftDetail = {
  id: number
  recipe: RecipeInput
  warnings: string[]
  found: true
}

const summaryOf = (draft: repository.DraftRow): DraftSummary => ({
  id: draft.id,
  title: draft.recipe.title,
  sourceUrl: draft.sourceUrl,
  sourceName: draft.recipe.sourceName ?? '',
  warnings: draft.warnings,
  updatedAt: draft.updatedAt.toISOString(),
})

/**
 * Keeps a recipe as a draft to finish later. A page drafted before has its
 * draft replaced, and only the newest drafts are kept.
 */
export async function saveDraft(
  userId: number,
  recipe: RecipeInput,
  warnings: string[],
): Promise<DraftSummary> {
  const sourceUrl = recipe.sourceUrl ?? ''
  const earlier = sourceUrl
    ? await repository.findDraftFromSource(userId, sourceUrl)
    : undefined
  const saved = earlier
    ? await repository.updateDraft(earlier.id, { recipe, warnings })
    : await repository.createDraft(userId, { sourceUrl, recipe, warnings })

  await repository.deleteOldDrafts(userId, MAX_DRAFTS)
  return summaryOf(saved)
}

/** Someone's drafts, the newest first. */
export async function listDrafts(userId: number): Promise<DraftSummary[]> {
  const drafts = await repository.findDrafts(userId)
  return drafts.map(draft => summaryOf(draft))
}

/** One of someone's drafts, to finish in the recipe form. */
export async function getDraft(
  userId: number,
  id: number,
): Promise<DraftDetail | undefined> {
  const draft = await repository.findDraft(userId, id)
  return (
    draft && {
      id: draft.id,
      recipe: draft.recipe,
      warnings: draft.warnings,
      found: true,
    }
  )
}

/** Deletes one of someone's drafts, once saved or not wanted. */
export function deleteDraft(userId: number, id: number) {
  return repository.deleteDraft(userId, id)
}
