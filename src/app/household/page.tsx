import { HouseholdPage } from '@/components/household'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Household | Feast Planner',
  robots: { index: false, follow: false },
}

export default function Household() {
  return <HouseholdPage />
}
