import { SaveFromBrowser } from '@/components/recipe/save-from-browser'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Save a recipe | Feast Planner',
  robots: { index: false, follow: false },
}

// Where the bookmarklet sends recipe pages, with the page after the #
export default function SavePage() {
  return <SaveFromBrowser />
}
