'use client'

import { redirect } from 'next/navigation'
import { PantryContent } from './pantry-content'
import { LogoLoader } from '@/components/common'
import { useSessionStatus } from '@/hooks/use-session-status'

/**
 * The things the person has at home, which their shopping list leaves off,
 * kept for every device and shared with their household.
 */
export function PantryPage() {
  const status = useSessionStatus()

  if (status === 'loading') return <LogoLoader />
  if (status === 'unauthenticated') redirect('/')
  return <PantryContent />
}
