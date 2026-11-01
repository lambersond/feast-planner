import { RecipeLibrary } from '@/components/recipe/recipe-library'
import { parseId } from '@/utils/parse-id'
import type { MyRecipesProps } from './types'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'My recipes | Feast Planner',
  robots: { index: false, follow: false },
}

// The extension links to a draft it kept, to finish here
export default async function MyRecipes({ searchParams }: MyRecipesProps) {
  const { draft } = await searchParams
  const draftId = typeof draft === 'string' ? parseId(draft) : undefined
  return <RecipeLibrary draftId={draftId} />
}
