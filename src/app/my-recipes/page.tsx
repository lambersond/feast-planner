'use client'

import { type MouseEvent, useState } from 'react'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { RecipeModal } from '@/components/modals/recipe-modal'
import { RecipeCard } from '@/components/recipe/recipe-card'
import { useDataApis, useRecipes } from '@/hooks/use-recipes'
import { fetchUserRecipes } from '@/utils/fetch-user-recipes'
import Loading from '../loading'
import type { Recipe } from '@prisma/client'

export default function MyRecipes() {
  const session = useSession()
  const { setRecipes } = useDataApis()

  if (session.status === 'loading') return <Loading />
  if (session.status === 'unauthenticated') redirect('/')

  fetchUserRecipes().then(setRecipes)

  return <PageContent />
}

const PageContent = () => {
  const recipesStored = useRecipes()

  const [recipe, setRecipe] = useState<Recipe>()

  const onEdit = (item: Recipe) => (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()

    setRecipe(item)
  }

  const onClose = () => setRecipe(undefined)

  return (
    <div className='flex flex-wrap gap-2 mt-16 max-w-screen-lg'>
      {recipesStored.map(recipe => (
        <RecipeCard key={recipe.id} recipe={recipe} onEdit={onEdit(recipe)} />
      ))}
      <RecipeModal open={!!recipe} onClose={onClose} recipe={recipe} />
    </div>
  )
}
