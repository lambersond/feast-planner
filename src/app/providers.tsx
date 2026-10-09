'use client'
import { SessionProvider, useSession } from 'next-auth/react'
import { ModalProvider } from '@/hooks/use-modals'
import { RecipesProvider, useLoadRecipes } from '@/hooks/use-recipes'
import type { ReactNode } from 'react'

// Loads the recipe list once signed in, so every page and modal can use it
function RecipesLoader(): ReactNode {
  const { status } = useSession()
  useLoadRecipes(status === 'authenticated')
  return
}

export function Providers({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <SessionProvider>
      <RecipesProvider>
        <RecipesLoader />
        <ModalProvider>{children}</ModalProvider>
      </RecipesProvider>
    </SessionProvider>
  )
}
