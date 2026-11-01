import { useEffect, useState } from 'react'
import { isDetail } from './utils'
import type { RecipeDetail, RecipeSummary } from '@/schemas/types'

/** Loads the full recipe (ingredients and steps) when only a summary is known. */
export function useRecipeDetail(recipe?: RecipeSummary | RecipeDetail) {
  const [detail, setDetail] = useState<RecipeDetail | undefined>(() =>
    recipe && isDetail(recipe) ? recipe : undefined,
  )
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (!recipe?.id || isDetail(recipe)) return

    let cancelled = false
    fetch(`/api/recipe/${recipe.id}`, { credentials: 'include' })
      .then(async response => {
        if (!response.ok) throw new Error('Not found')
        const body = (await response.json()) as RecipeDetail
        if (!cancelled) setDetail(body)
      })
      .catch(() => {
        if (!cancelled) setError("This recipe couldn't be loaded.")
      })

    return () => {
      cancelled = true
    }
  }, [recipe])

  return { detail, error }
}
