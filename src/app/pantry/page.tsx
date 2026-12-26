import { PantryPage } from '@/components/pantry'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Pantry | Feast Planner',
  robots: { index: false, follow: false },
}

export default function Pantry() {
  return <PantryPage />
}
