'use client'

import { useSession } from 'next-auth/react'
import Loading from '../loading'
import { UpcomingMeals } from '@/components/meal-plan/upcoming-meals'
import type { HomeForSessionProps } from './types'

// Who's signed in is only known in the browser, so only this part of home
// waits for it; what signed-out visitors see is drawn on the server
export function HomeForSession({ signedOut }: HomeForSessionProps) {
  const { status } = useSession()

  if (status === 'loading') return <Loading />
  return status === 'authenticated' ? <UpcomingMeals /> : signedOut
}
