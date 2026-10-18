import { useCallback, useEffect, useState } from 'react'
import type { ImportedRecipe } from '@/components/recipe/recipe-import'

/** A recipe kept as a draft to finish, as lists show it. */
export type DraftSummary = {
  id: number
  title: string
  sourceUrl: string
  sourceName: string
  warnings: string[]
  updatedAt: string
}

/** A draft as the recipe form opens it. */
export type DraftDetail = ImportedRecipe & { id: number }

/** Opens one of someone's drafts, or throws when it can't be loaded. */
export async function fetchDraft(id: number): Promise<DraftDetail> {
  const response = await fetch(`/api/recipe/drafts/${id}`, {
    credentials: 'include',
  })
  if (!response.ok) throw new Error('That draft couldn’t be opened.')
  return (await response.json()) as DraftDetail
}

/** Deletes one of someone's drafts, or throws when it couldn't be. */
export async function deleteDraft(id: number) {
  const response = await fetch(`/api/recipe/drafts/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  })
  // Gone already is as good as deleted
  if (!response.ok && response.status !== 404) {
    throw new Error('That draft couldn’t be discarded. Try again.')
  }
}

/**
 * The signed-in user's drafts, loaded once, with a way to drop one from the
 * list once it's saved or discarded. None while they load or if they can't.
 */
export function useDrafts() {
  const [drafts, setDrafts] = useState<DraftSummary[]>([])

  useEffect(() => {
    let cancelled = false
    fetch('/api/recipe/drafts', { credentials: 'include' })
      .then(async response => {
        if (!response.ok) return
        const body = (await response.json()) as { drafts: DraftSummary[] }
        if (!cancelled) setDrafts(body.drafts)
      })
      // Drafts are a nicety; the recipes still show without them
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const drop = useCallback((id: number) => {
    setDrafts(current => current.filter(draft => draft.id !== id))
  }, [])

  return { drafts, drop }
}
