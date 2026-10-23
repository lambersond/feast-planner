import { ShoppingListPage } from '@/components/shopping-list'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Shopping list | Feast Planner',
  robots: { index: false, follow: false },
}

export default function ShoppingList() {
  return <ShoppingListPage />
}
