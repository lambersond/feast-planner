import { cache } from 'react'
import { notFound } from 'next/navigation'
import { recipeMetadata } from './recipe-metadata'
import { PrintableRecipeDetails } from '@/components/recipe/recipe-details'
import { getSessionUserId } from '@/lib/auth'
import { planScopeFor } from '@/server/household/plan-scope'
import { swapService } from '@/server/pantry'
import { recipeService } from '@/server/recipe'
import type { RecipePageProps } from './types'
import type { RecipeDetail } from '@/schemas/types'
import type { Metadata } from 'next'

// Shared by generateMetadata and the page, so the recipe loads once
const loadRecipe = cache(async (rawId: string) => {
  const id = Number(rawId)
  if (!Number.isSafeInteger(id) || id <= 0) return

  const viewerId = await getSessionUserId()
  const recipe = await recipeService.getRecipe(id, viewerId)
  return (
    recipe && {
      recipe,
      viewerId,
      isAuthor: recipe.authorId === viewerId,
      signedIn: viewerId !== undefined,
    }
  )
})

// The swaps the person's kitchen keeps for the recipe, their household's
// while they're in one, when they're signed in and it needs something or
// they keep some for it
async function yourSwapsFor(
  viewerId: number | undefined,
  recipe: RecipeDetail,
) {
  if (viewerId === undefined) return
  const scope = await planScopeFor(viewerId)
  const views = await swapService.viewsFor(scope, [recipe])
  return views.get(recipe.id)
}

export async function generateMetadata({
  params,
}: RecipePageProps): Promise<Metadata> {
  const { id } = await params
  const found = await loadRecipe(id)
  if (!found) return { title: 'Recipe not found | Feast Planner' }

  return recipeMetadata(found.recipe)
}

export default async function RecipePage({
  params,
}: Readonly<RecipePageProps>) {
  const { id } = await params
  const found = await loadRecipe(id)
  if (!found) notFound()
  const yourSwaps = await yourSwapsFor(found.viewerId, found.recipe)

  return (
    <PrintableRecipeDetails
      recipe={found.recipe}
      isAuthor={found.isAuthor}
      signedIn={found.signedIn}
      yourSwaps={yourSwaps}
    />
  )
}
