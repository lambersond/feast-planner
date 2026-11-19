'use client'
import { SessionProvider, useSession } from 'next-auth/react'
import { AppStart } from './app-start'
import { ModalProvider } from '@/components/modals/modal-provider'
import { PlannedMealsProvider } from '@/components/providers/planned-meals-provider'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { useClaimDevice } from '@/hooks/use-claim-device'
import { useLoadPlannedMeals } from '@/hooks/use-planned-meals'
import { useRecheckSession } from '@/hooks/use-recheck-session'
import { useLoadRecipes } from '@/hooks/use-recipes'
import { useSavePlannedRecipes } from '@/hooks/use-save-planned-recipes'
import { useSendWaitingChanges } from '@/hooks/use-send-waiting-changes'
import type { ReactNode } from 'react'

// As someone signs in, deletes what the device kept of anyone else's, then
// loads the recipes and the meal plan, so every page and modal can use them,
// saves the plan's recipes for offline, and sends the shopping list's
// changes made offline once the connection's back, as it checks who's
// signed in again, when that couldn't be checked offline
function UserDataLoader(): ReactNode {
  const { status, data } = useSession()
  const signedIn = status === 'authenticated'
  useClaimDevice(data?.user?.id)
  useRecheckSession()
  useLoadRecipes(signedIn)
  useLoadPlannedMeals(signedIn)
  useSavePlannedRecipes()
  useSendWaitingChanges(data?.user?.id)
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
