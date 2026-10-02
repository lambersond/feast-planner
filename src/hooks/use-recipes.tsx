import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  use,
  useState,
} from 'react'
import { selectNUnique } from '@/utils/select-n-unique'
import type { Recipe } from '@/generated/prisma/browser'

const DataContext = createContext<Recipe[]>([])
const ApiContext = createContext<Dispatch<SetStateAction<Recipe[]>>>(() => [])
const FilterDataContext = createContext<string>('')
const FilterApiContext = createContext<Dispatch<SetStateAction<string>>>(
  () => '',
)

export function RecipesProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [data, setData] = useState<Recipe[]>([])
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

export function useDataApis() {
  const setRecipes = use(ApiContext)

  const addRecipe = (recipe: Recipe) => {
    setRecipes(prev => [...prev, recipe])
  }

  const deleteRecipe = (id: number) => {
    setRecipes(prev => prev.filter(i => i.id !== id))
  }

  return { addRecipe, deleteRecipe, setRecipes }
}

export function useRecipes() {
  const filter = use(FilterDataContext)

  return filter.trim().length > 1
    ? use(DataContext).filter(i =>
        i.title.toLowerCase().includes(filter.toLowerCase()),
      )
    : use(DataContext)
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
