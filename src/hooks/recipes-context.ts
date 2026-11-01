import { createContext } from 'react'
import type { RecipesApi, RecipesStatus } from './types'
import type { RecipeSummary } from '@/schemas/types'

export const RecipesContext = createContext<RecipeSummary[]>([])
export const RecipesStatusContext = createContext<RecipesStatus>('idle')
export const RecipesApiContext = createContext<RecipesApi>({
  setRecipes: () => [],
  setStatus: () => 'idle',
})
