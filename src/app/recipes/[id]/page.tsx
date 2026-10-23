import { cache } from 'react'
import { notFound } from 'next/navigation'
import { RecipeDetails } from '@/components/recipe/recipe-details'
import { SHARE_LOGO } from '@/constants'
import { getSessionUserId } from '@/lib/auth'
import { recipeService } from '@/server/recipe'
import type { Metadata } from 'next'

type Props = { params: Promise<{ id: string }> }

// Shared by generateMetadata and the page, so the recipe loads once
const loadRecipe = cache(async (rawId: string) => {
  const id = Number(rawId)
  if (!Number.isSafeInteger(id) || id <= 0) return

  const viewerId = await getSessionUserId()
  const recipe = await recipeService.getRecipe(id, viewerId)
  return (
    recipe && {
      recipe,
      isAuthor: recipe.authorId === viewerId,
      signedIn: viewerId !== undefined,
    }
  )
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const found = await loadRecipe(id)
  if (!found) return { title: 'Recipe not found | Feast Planner' }

  const { recipe } = found
  const title = `${recipe.title} | Feast Planner`
  const description = recipe.description || undefined

  // Only public recipes get share previews and can be indexed
  if (!recipe.public) {
    return { title, description, robots: { index: false, follow: false } }
  }

  return {
    title,
    description,
    openGraph: {
      type: 'article',
      url: `/recipes/${recipe.id}`,
      siteName: 'Feast Planner',
      title: recipe.title,
      description,
      images: recipe.imageUrl ? [recipe.imageUrl] : [SHARE_LOGO],
    },
    // A recipe's photo is shown large; the square logo beside the text
    twitter: { card: recipe.imageUrl ? 'summary_large_image' : 'summary' },
  }
}

export default async function RecipePage({ params }: Props) {
  const { id } = await params
  const found = await loadRecipe(id)
  if (!found) notFound()

  return (
    <RecipeDetails
      recipe={found.recipe}
      isAuthor={found.isAuthor}
      signedIn={found.signedIn}
    />
  )
}
