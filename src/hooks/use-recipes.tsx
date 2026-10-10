import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  use,
  useEffect,
  useState,
} from 'react'
import { fetchUserRecipes } from '@/utils/fetch-user-recipes'
import type { RecipeDetail, RecipeSummary } from '@/schemas/recipe-schema'

export type RecipesStatus = 'idle' | 'loading' | 'ready' | 'error'

type RecipesApi = {
  setRecipes: Dispatch<SetStateAction<RecipeSummary[]>>
  setStatus: Dispatch<SetStateAction<RecipesStatus>>
}

const DataContext = createContext<RecipeSummary[]>([])
const StatusContext = createContext<RecipesStatus>('idle')
const ApiContext = createContext<RecipesApi>({
  setRecipes: () => [],
  setStatus: () => 'idle',
})

export function RecipesProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [recipes, setRecipes] = useState<RecipeSummary[]>([])
  const [status, setStatus] = useState<RecipesStatus>('idle')
  const [api] = useState<RecipesApi>(() => ({ setRecipes, setStatus }))

  return (
    <DataContext.Provider value={recipes}>
      <StatusContext.Provider value={status}>
        <ApiContext.Provider value={api}>{children}</ApiContext.Provider>
      </StatusContext.Provider>
    </DataContext.Provider>
  )
}

/**
 * Loads the signed-in user's recipes while `enabled`, and again whenever the
 * tab comes back into view, to pick up changes made elsewhere.
 */
export function useLoadRecipes(enabled: boolean) {
  const { setRecipes, setStatus } = use(ApiContext)

  useEffect(() => {
    if (!enabled) {
      // Signed out: don't keep the last user's recipes around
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

    load(false)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [enabled, setRecipes, setStatus])
}

function toSummary(recipe: RecipeDetail): RecipeSummary {
  return {
    id: recipe.id,
    authorId: recipe.authorId,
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
  const { setRecipes } = use(ApiContext)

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

  /** Loads the recipes again, such as after finding one deleted elsewhere. */
  const refreshRecipes = () =>
    fetchUserRecipes().then(setRecipes, () => {
      // keep the list already shown
    })

  return { addRecipe, replaceRecipe, deleteRecipe, refreshRecipes, setRecipes }
}

export function useRecipes() {
  return use(DataContext)
}

/** Whether the user's recipes have loaded yet. */
export function useRecipesStatus() {
  return use(StatusContext)
}

/** Every tag used across the user's recipes, for suggestions. */
export function useRecipeTags() {
  const tags = use(DataContext).flatMap(recipe => recipe.tags ?? [])
  return [...new Set(tags)].toSorted()
}

/** How many of the user's own recipes are public, not counting `exceptId`. */
export function usePublicRecipeCount(userId?: number, exceptId?: number) {
  return use(DataContext).filter(
    recipe =>
      recipe.public && recipe.authorId === userId && recipe.id !== exceptId,
  ).length
}
