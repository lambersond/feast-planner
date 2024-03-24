'use client'
import { SessionProvider } from 'next-auth/react'
import { FoodItemsProvider } from '@/hooks/use-food-items'
import { AppBar } from '../app-bar'

export function PageContainer({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <main className='flex min-h-screen max-h-screen min-w-screen flex-col items-center gap-8 overflow-hidden bg-[#1c1f29]'>
      <SessionProvider>
        <FoodItemsProvider>
          <AppBar />
          {children}
        </FoodItemsProvider>
      </SessionProvider>
    </main>
  )
}
