'use client'

import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { ShoppingListContent } from './shopping-list-content'
import { LogoLoader } from '@/components/common'

/**
 * What to buy for the meals planned from today on, made from their recipes,
 * with what's been checked off saved for every device.
 */
export function ShoppingListPage() {
  const { status } = useSession()

  if (status === 'loading') return <LogoLoader />
  if (status === 'unauthenticated') redirect('/')
  return <ShoppingListContent />
}
