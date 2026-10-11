import { CookedPage } from '@/components/meal-plan/cooked'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Cooked meals | Feast Picker',
  robots: { index: false, follow: false },
}

export default function Cooked() {
  return <CookedPage />
}
