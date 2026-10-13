import { PlanMealsPage } from '@/components/plan-meals'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Plan meals | Feast Picker',
  robots: { index: false, follow: false },
}

export default function Plan() {
  return <PlanMealsPage />
}
