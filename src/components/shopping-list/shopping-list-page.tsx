'use client'

import { redirect } from 'next/navigation'
import { ShoppingListContent } from './shopping-list-content'
import { LogoLoader } from '@/components/common'
import { useSessionStatus } from '@/hooks/use-session-status'

/**
 * What to buy for the meals planned from today on, made from their recipes,
 * with what's been checked off saved for every device.
 */
export function ShoppingListPage() {
  const status = useSessionStatus()

  if (status === 'loading') return <LogoLoader />
  if (status === 'unauthenticated') redirect('/')
  return <ShoppingListContent />
}
