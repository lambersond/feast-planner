'use client'

import { CalendarDays, Plus } from 'lucide-react'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { MealPlanner } from './meal-planner'
import { Alert, Button, LogoLoader } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import { usePlannedMealsStatus } from '@/hooks/use-planned-meals'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'

const isLoading = (status: string) => status === 'idle' || status === 'loading'

function PlanMeals() {
  const { openModal } = useModals()
  const recipes = useRecipes()
  const status = useRecipesStatus()
  const planStatus = usePlannedMealsStatus()

  // Picking waits for the plan too, so picks don't land on meals already
  // planned. If the plan fails to load, picking still works.
  if (isLoading(status) || (status === 'ready' && isLoading(planStatus))) {
    return <LogoLoader />
  }

  return (
    <div className='flex w-full flex-col gap-6 pt-8'>
      <header>
        <h1 className='font-display text-3xl'>Plan meals</h1>
        <p className='mt-1 text-sm text-text-secondary'>
          Pick meals from your recipes, then choose when to have them.
        </p>
      </header>

      {status === 'error' && (
        <Alert tone='error'>
          Your recipes couldn’t be loaded. Refresh the page to try again.
        </Alert>
      )}

      {status === 'ready' && recipes.length === 0 && (
        <div className='flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border-dark px-6 py-16 text-center'>
          <CalendarDays className='size-12 text-text-tertiary' />
          <p className='max-w-sm text-text-secondary'>
            Save a few recipes first, then come back to plan your meals.
          </p>
          <Button icon={Plus} onClick={() => openModal('RecipeModal', {})}>
            Add a recipe
          </Button>
        </div>
      )}

      {status === 'ready' && recipes.length > 0 && <MealPlanner />}
    </div>
  )
}

/**
 * Picks meals from the user's recipes and schedules them, ready to add to
 * the plan. The picks are kept in this browser, so leaving to look at a
 * recipe and coming back loses nothing.
 */
export function PlanMealsPage() {
  const { status } = useSession()

  if (status === 'loading') return <LogoLoader />
  if (status === 'unauthenticated') redirect('/')
  return <PlanMeals />
}
