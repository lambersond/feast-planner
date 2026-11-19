'use client'

import { redirect } from 'next/navigation'
import Loading from '../loading'
import { useSessionStatus } from '@/hooks/use-session-status'
import type { ReactNode } from 'react'

/**
 * What's in it once the person's signed in, so the page around it can be
 * drawn on the server. Anyone who isn't signed in is sent home.
 */
export function SignedIn({ children }: Readonly<{ children: ReactNode }>) {
  const status = useSessionStatus()

  if (status === 'loading') return <Loading />
  if (status === 'unauthenticated') redirect('/')

  return children
}
