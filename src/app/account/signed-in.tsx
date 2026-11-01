'use client'

import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Loading from '../loading'
import type { ReactNode } from 'react'

/**
 * What's in it once the person's signed in, so the page around it can be
 * drawn on the server. Anyone who isn't signed in is sent home.
 */
export function SignedIn({ children }: Readonly<{ children: ReactNode }>) {
  const session = useSession()

  if (session.status === 'loading') return <Loading />
  if (session.status === 'unauthenticated') redirect('/')

  return children
}
