import { use, useEffect, useRef } from 'react'
import { usePlanToLoad } from './plan-scope'
import {
  RecipesApiContext,
  RecipesContext,
  RecipesStatusContext,
} from './recipes-context'
import { fetchUserRecipes } from '@/utils/fetch-user-recipes'
import type { RecipeDetail, RecipeSummary } from '@/schemas/types'

/**
 * Loads the signed-in user's library, their recipes and their household's,
 * while `enabled`. It loads again whenever the tab comes back into view, to
 * pick up changes made elsewhere, and when they join or leave a household,
 * which changes whose recipes are in it.
 */
export function useLoadRecipes(enabled: boolean) {
  const { setRecipes, setStatus } = use(RecipesApiContext)
  const { householdChanges } = usePlanToLoad()
  // Once a list is shown, loading again keeps it until the new one is in
  const shown = useRef(false)

  useEffect(() => {
    if (!enabled) {
      // Signed out: don't keep the last user's recipes around
      shown.current = false
      setRecipes([])
      setStatus('idle')
      return
    }

    let cancelled = false
    const load = (inBackground: boolean) => {
      if (!inBackground) setStatus('loading')
      fetchUserRecipes().then(
        recipes => {
          if (cancelled) return
          shown.current = true
          setRecipes(recipes)
          setStatus('ready')
        },
        () => {
          // A failed refresh keeps the list already shown
          if (!cancelled && !inBackground) setStatus('error')
        },
      )
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') load(true)
    }

    load(shown.current)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [enabled, householdChanges, setRecipes, setStatus])
}

function toSummary(recipe: RecipeDetail): RecipeSummary {
  return {
    id: recipe.id,
    authorId: recipe.authorId,
    // Kept only when it's another member's, as the library has it
    ...(recipe.addedBy ? { addedBy: recipe.addedBy } : {}),
    ...(recipe.editAs ? { editAs: recipe.editAs } : {}),
    title: recipe.title,
    sourceUrl: recipe.sourceUrl,
    sourceName: recipe.sourceName,
    imageUrl: recipe.imageUrl,
    public: recipe.public,
    tags: recipe.tags,
    prepTime: recipe.prepTime,
    cookTime: recipe.cookTime,
    totalTime: recipe.totalTime,
  }
}

export function useDataApis() {
  const { setRecipes, setStatus } = use(RecipesApiContext)

  const addRecipe = (recipe: RecipeDetail) => {
    setRecipes(prev => [...prev, toSummary(recipe)])
  }

  const replaceRecipe = (recipe: RecipeDetail) => {
    setRecipes(prev =>
      prev.map(item => (item.id === recipe.id ? toSummary(recipe) : item)),
    )
  }

  const deleteRecipe = (id: number) => {
    setRecipes(prev => prev.filter(i => i.id !== id))
  }

  /**
   * Loads the recipes again, such as after finding one deleted elsewhere,
   * and gives them, or nothing when they couldn't be loaded.
   */
  const refreshRecipes = () =>
    fetchUserRecipes().then(
      recipes => {
        setRecipes(recipes)
        return recipes
      },
      () => {
        // keep the list already shown
      },
    )

  /**
   * Loads the recipes again after they failed to load, as on Try again,
   * saying they're loading until they're in, or that they failed again.
   */
  const reloadRecipes = async () => {
    setStatus('loading')
    const recipes = await refreshRecipes()
    setStatus(recipes ? 'ready' : 'error')
  }

  return {
    addRecipe,
    replaceRecipe,
    deleteRecipe,
    refreshRecipes,
    reloadRecipes,
    setRecipes,
  }
}

export function useRecipes() {
  return use(RecipesContext)
}

/** Whether the user's recipes have loaded yet. */
export function useRecipesStatus() {
  return use(RecipesStatusContext)
}

/** Every tag used across the user's recipes, for suggestions. */
export function useRecipeTags() {
  const tags = use(RecipesContext).flatMap(recipe => recipe.tags ?? [])
  return [...new Set(tags)].toSorted()
}

/**
 * How many of the user's own recipes are public, not counting `exceptId`:
 * the ones they made, not their household's, which count for whoever made
 * them.
 */
export function usePublicRecipeCount(userId?: number, exceptId?: number) {
  return use(RecipesContext).filter(
    recipe =>
      recipe.public && recipe.authorId === userId && recipe.id !== exceptId,
  ).length
}
