'use client'

import { useState } from 'react'
import { BookOpen, Plus, Search, SearchX } from 'lucide-react'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Loading from '../loading'
import { Alert } from '@/components/common/alert'
import { Button } from '@/components/common/button'
import { RecipeCard } from '@/components/recipe/recipe-card'
import { useModals } from '@/hooks/use-modals'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import type { RecipeSummary } from '@/schemas/recipe-schema'

function matches(recipe: RecipeSummary, query: string) {
  return (
    recipe.title.toLowerCase().includes(query) ||
    recipe.tags.some(tag => tag.includes(query))
  )
}

export default function MyRecipes() {
  const session = useSession()
  const status = useRecipesStatus()

  if (session.status === 'unauthenticated') redirect('/')
  if (session.status === 'loading' || status === 'idle' || status === 'loading')
    return <Loading />

  return <PageContent />
}

const PageContent = () => {
  const recipes = useRecipes()
  const status = useRecipesStatus()
  const { openModal } = useModals()
  const [query, setQuery] = useState('')

  const search = query.trim().toLowerCase()
  const shown = search
    ? recipes.filter(recipe => matches(recipe, search))
    : recipes

  const addRecipe = () => {
    openModal('RecipeModal', {})
  }

  return (
    <div className='flex w-full flex-col gap-6 pt-8'>
      <header className='flex flex-wrap items-end justify-between gap-4'>
        <div>
          <h1 className='text-3xl font-bold tracking-tight'>My recipes</h1>
          {recipes.length > 0 && (
            <p className='mt-1 text-sm text-slate-400'>
              {recipes.length} {recipes.length === 1 ? 'recipe' : 'recipes'}
            </p>
          )}
        </div>
        {recipes.length > 0 && (
          <div className='relative w-full sm:w-72'>
            <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400' />
            <input
              type='search'
              aria-label='Search recipes'
              placeholder='Search by name or tag'
              value={query}
              onChange={event => setQuery(event.target.value)}
              className='h-10 w-full rounded-lg border border-slate-700 bg-slate-800/60 pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/30 focus:outline-none'
            />
          </div>
        )}
      </header>

      {status === 'error' && (
        <Alert tone='error'>
          Your recipes couldn’t be loaded. Refresh the page to try again.
        </Alert>
      )}

      {status === 'ready' && recipes.length === 0 && (
        <div className='flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-700 px-6 py-16 text-center'>
          <BookOpen className='size-12 text-slate-500' />
          <div>
            <h2 className='text-xl font-semibold'>No recipes yet</h2>
            <p className='mt-1 max-w-sm text-slate-400'>
              Paste a link from any recipe site or Pinterest and Feast Picker
              saves the ingredients and steps for you.
            </p>
          </div>
          <Button size='lg' icon={Plus} onClick={addRecipe}>
            Add your first recipe
          </Button>
        </div>
      )}

      {recipes.length > 0 && shown.length === 0 && (
        <div className='flex flex-col items-center gap-3 py-16 text-center text-slate-400'>
          <SearchX className='size-10' />
          <p>No recipes match “{query.trim()}”.</p>
        </div>
      )}

      {shown.length > 0 && (
        <ul className='grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
          {shown.map((recipe, index) => (
            <li key={recipe.id} className='flex'>
              <RecipeCard recipe={recipe} eager={index < 4} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
