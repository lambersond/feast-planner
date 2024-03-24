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
import type { FoodItem } from '@prisma/client'

const DataContext = createContext<FoodItem[]>([])
const ApiContext = createContext<Dispatch<SetStateAction<FoodItem[]>>>(() => [])
const FilterDataContext = createContext<string>('')
const FilterApiContext = createContext<Dispatch<SetStateAction<string>>>(() => '')

export function FoodItemsProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [data, setData] = useState<FoodItem[]>([])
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

      const data: { posts: FoodItem[] } = await res.json()

      setData(data.posts || [])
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

export function useFoodItems() {
  const filter = use(FilterDataContext)

  return filter.trim().length > 1
    ? use(DataContext).filter(i => i.title.toLowerCase().includes(filter.toLowerCase()))
    : use(DataContext)
}

export function useSetFoodItems() {
  const setFoodItems = use(ApiContext)
  const setFilter = use(FilterApiContext)

  return { setFoodItems, setFilter }
}

export function useMealGeneration() {
  const data = use(DataContext)

  const generator = (n: number) => {
    return selectNUnique(data, n)
  }

  return { generator, limit: data.length }
}
