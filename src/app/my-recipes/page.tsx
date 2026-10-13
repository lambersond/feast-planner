import { RecipeLibrary } from '@/components/recipe/recipe-library'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'My recipes | Feast Picker',
  robots: { index: false, follow: false },
}

export default function MyRecipes() {
  return <RecipeLibrary />
}
