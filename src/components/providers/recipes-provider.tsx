import { type ReactNode, useState } from 'react'
import {
  RecipesApiContext,
  RecipesContext,
  RecipesStatusContext,
} from '@/hooks/recipes-context'
import type { RecipesApi, RecipesStatus } from '@/hooks/types'
import type { RecipeSummary } from '@/schemas/types'

export function RecipesProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [recipes, setRecipes] = useState<RecipeSummary[]>([])
  const [status, setStatus] = useState<RecipesStatus>('idle')
  const [api] = useState<RecipesApi>(() => ({ setRecipes, setStatus }))

  return (
    <RecipesContext.Provider value={recipes}>
      <RecipesStatusContext.Provider value={status}>
        <RecipesApiContext.Provider value={api}>
          {children}
        </RecipesApiContext.Provider>
      </RecipesStatusContext.Provider>
    </RecipesContext.Provider>
  )
}
