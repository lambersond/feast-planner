import { SHARE_LOGO } from '@/constants'
import type { RecipeDetail } from '@/schemas/types'
import type { Metadata } from 'next'

/** A recipe's page title and description, and how it's shared. */
export function recipeMetadata(recipe: RecipeDetail): Metadata {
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
