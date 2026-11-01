import { WeekPage } from '@/components/meal-plan/week'
import type { WeekProps } from './types'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Week | Feast Planner',
  robots: { index: false, follow: false },
}

// The browser knows which week is this week, so the page works it out there
export default async function Week({ searchParams }: WeekProps) {
  const { start } = await searchParams
  const weekStart = typeof start === 'string' ? start : undefined
  return <WeekPage start={weekStart} />
}
