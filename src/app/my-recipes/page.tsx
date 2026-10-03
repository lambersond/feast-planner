'use client'

import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Loading from '../loading'
import { RecipeCard } from '@/components/recipe/recipe-card'
import { useModals } from '@/hooks/use-modals'
import { useDataApis, useRecipes } from '@/hooks/use-recipes'
import { fetchUserRecipes } from '@/utils/fetch-user-recipes'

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
  const { openModal } = useModals()

  const openRecipeModal = () => {
    openModal('RecipeModal', {})
  }

  return (
    <div className='flex flex-wrap gap-2 mt-16 max-w-[1096px]'>
      {recipesStored.length === 0 ? (
        <div className='flex flex-col items-center justify-center mt-16 gap-4'>
          <Typography variant='h4'>No recipes found!</Typography>
          <Button
            size='large'
            className='h-20 text-xl w-72'
            variant='outlined'
            onClick={openRecipeModal}
          >
            add a recipe to begin
          </Button>
        </div>
      ) : (
        recipesStored.map(recipe => (
          <RecipeCard key={recipe.id} recipe={recipe} />
        ))
      )}
    </div>
  )
}
