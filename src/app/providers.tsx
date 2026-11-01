'use client'
import { SessionProvider, useSession } from 'next-auth/react'
import { AppStart } from './app-start'
import { ModalProvider } from '@/components/modals/modal-provider'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { useLoadPlannedMeals } from '@/hooks/use-planned-meals'
import { useLoadRecipes } from '@/hooks/use-recipes'
import type { ReactNode } from 'react'

// Loads the recipes and the meal plan once signed in, so every page and modal
// can use them
function UserDataLoader(): ReactNode {
  const { status } = useSession()
  const signedIn = status === 'authenticated'
  useLoadRecipes(signedIn)
  useLoadPlannedMeals(signedIn)
  return
}

export function Providers({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <SessionProvider>
      <AppStart />
      <RecipesProvider>
        <PlannedMealsProvider>
          <UserDataLoader />
          <ModalProvider>{children}</ModalProvider>
        </PlannedMealsProvider>
      </RecipesProvider>
    </SessionProvider>
  )
}
