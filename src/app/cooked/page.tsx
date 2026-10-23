import { CookedPage } from '@/components/meal-plan/cooked'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Cooked meals | Feast Planner',
  robots: { index: false, follow: false },
}

export default function Cooked() {
  return <CookedPage />
}
