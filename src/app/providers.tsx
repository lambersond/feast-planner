'use client'
import { SessionProvider } from 'next-auth/react'
import { FoodItemsProvider } from '@/hooks/use-food-items'
import type { ReactNode } from 'react'

export function Providers({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <SessionProvider>
      <FoodItemsProvider>{children}</FoodItemsProvider>
    </SessionProvider>
  )
}
