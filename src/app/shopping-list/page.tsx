import { ShoppingListPage } from '@/components/shopping-list'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Shopping list | Feast Picker',
  robots: { index: false, follow: false },
}

export default function ShoppingList() {
  return <ShoppingListPage />
}
