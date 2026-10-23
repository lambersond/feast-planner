import { PlanMealsPage } from '@/components/plan-meals'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Plan meals | Feast Planner',
  robots: { index: false, follow: false },
}

export default function Plan() {
  return <PlanMealsPage />
}
