import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  use,
  useState,
} from 'react'
import { selectNUnique } from '@/utils/select-n-unique'
import type { RecipeDetail, RecipeSummary } from '@/schemas/recipe-schema'

const DataContext = createContext<RecipeSummary[]>([])
const ApiContext = createContext<Dispatch<SetStateAction<RecipeSummary[]>>>(
  () => [],
)
const FilterDataContext = createContext<string>('')
const FilterApiContext = createContext<Dispatch<SetStateAction<string>>>(
  () => '',
)

export function RecipesProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [data, setData] = useState<RecipeSummary[]>([])
  const [filter, setFilter] = useState<string>('')

  return (
    <DataContext.Provider value={data}>
      <ApiContext.Provider value={setData}>
        <FilterDataContext.Provider value={filter}>
          <FilterApiContext.Provider value={setFilter}>
            {children}
          </FilterApiContext.Provider>
        </FilterDataContext.Provider>
      </ApiContext.Provider>
    </DataContext.Provider>
  )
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
  const setRecipes = use(ApiContext)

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

  return { addRecipe, replaceRecipe, deleteRecipe, setRecipes }
}

export function useRecipes() {
  const filter = use(FilterDataContext)

  return filter.trim().length > 1
    ? use(DataContext).filter(i =>
        i.title.toLowerCase().includes(filter.toLowerCase()),
      )
    : use(DataContext)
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

export function useSetRecipesFilter() {
  return use(FilterApiContext)
}

export function useMealGeneration() {
  const data = use(DataContext)

  const generator = (n: number) => {
    return selectNUnique(data, n)
  }

  return { generator, limit: data.length }
}
