'use client'

import { useState, type MouseEvent } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { RecipeModal } from '@/components/modals/recipe-modal'
import { RecipeCard } from '@/components/recipe/recipe-card'
import { RecipesProvider, useRecipes } from '@/hooks/use-recipes'
import type { Recipe } from '@prisma/client'

export default function Home() {
  const session = useSession()
  const router = useRouter()

  if (session.status === 'unauthenticated') {
    router.push('/')
  }

  if (session.status === 'loading') {
    return <div>Loading...</div>
  }

  return (
    <RecipesProvider>
      <PageContent />
    </RecipesProvider>
  )
}

const PageContent = () => {
  const recipes = useRecipes()

  const [recipe, setRecipe] = useState<Recipe | undefined>()

  const onEdit = (item: Recipe) => (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()

    setRecipe(item)
  }

  const onClose = () => {
    setRecipe(undefined)
  }

  return (
    <div>
      <div className='flex flex-wrap gap-2 mt-16 max-w-screen-lg'>
        {recipes.map(recipe => (
          <RecipeCard key={recipe.id} recipe={recipe} onEdit={onEdit(recipe)} />
        ))}
        <RecipeModal open={!!recipe} onClose={onClose} recipe={recipe} />
      </div>
    </div>
  )
}
