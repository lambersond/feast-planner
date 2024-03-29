import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  use,
  useEffect,
  useState,
} from 'react'
import { useSession } from 'next-auth/react'
import { selectNUnique } from '@/utils/select-n-unique'
import type { Recipe } from '@prisma/client'

const DataContext = createContext<Recipe[]>([])
const ApiContext = createContext<Dispatch<SetStateAction<Recipe[]>>>(() => [])
const FilterDataContext = createContext<string>('')
const FilterApiContext = createContext<Dispatch<SetStateAction<string>>>(() => '')

export function RecipesProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [data, setData] = useState<Recipe[]>([])
  const [filter, setFilter] = useState<string>('')
  const { status } = useSession()

  useEffect(() => {
    const fetchData = async () => {
      const res = await fetch('/api/user', {
        method: 'GET',
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
        },
      })

      const data: { recipes: Recipe[] } = await res.json()

      setData(data?.recipes || [])
    }
    status === 'authenticated' && fetchData()
  }, [status])

  return (
    <DataContext.Provider value={data}>
      <ApiContext.Provider value={setData}>
        <FilterDataContext.Provider value={filter}>
          <FilterApiContext.Provider value={setFilter}>{children}</FilterApiContext.Provider>
        </FilterDataContext.Provider>
      </ApiContext.Provider>
    </DataContext.Provider>
  )
}

export function useRecipes() {
  const filter = use(FilterDataContext)

  return filter.trim().length > 1
    ? use(DataContext).filter(i => i.title.toLowerCase().includes(filter.toLowerCase()))
    : use(DataContext)
}

export function useSetRecipes() {
  const setRecipes = use(ApiContext)
  const setFilter = use(FilterApiContext)

  return { setRecipes, setFilter }
}

export function useMealGeneration() {
  const data = use(DataContext)

  const generator = (n: number) => {
    return selectNUnique(data, n)
  }

  return { generator, limit: data.length }
}
