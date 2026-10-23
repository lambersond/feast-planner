import { WeekPage } from '@/components/meal-plan/week'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Week | Feast Planner',
  robots: { index: false, follow: false },
}

type Props = { searchParams: Promise<{ start?: string | string[] }> }

// The browser knows which week is this week, so the page works it out there
export default async function Week({ searchParams }: Props) {
  const { start } = await searchParams
  return <WeekPage start={typeof start === 'string' ? start : undefined} />
}
