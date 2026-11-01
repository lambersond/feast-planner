import { CalendarDays, CalendarPlus, Plus } from 'lucide-react'
import Link from 'next/link'
import { Button, buttonStyles } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import type { NothingPlannedProps } from './types'

/**
 * What the meal plan shows with nothing planned: a way to plan meals, or to
 * add a first recipe when there are none to plan from.
 */
export function NothingPlanned({ hasRecipes }: Readonly<NothingPlannedProps>) {
  const { openModal } = useModals()
  const hint = hasRecipes
    ? 'Pick meals from your recipes and choose when to have them. The next one shows up here.'
    : 'Save a few recipes, then plan when to have them. The next meal shows up here.'

  const addRecipe = () => {
    openModal('RecipeModal', {})
  }

  return (
    <div className='flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border-dark px-6 py-16 text-center'>
      <CalendarDays className='size-12 text-text-tertiary' />
      <div>
        <h2 className='text-xl font-semibold'>Nothing planned yet</h2>
        <p className='mt-1 max-w-sm text-text-secondary'>{hint}</p>
      </div>
      {hasRecipes ? (
        <Link href='/plan' className={buttonStyles({ size: 'lg' })}>
          <CalendarPlus aria-hidden className='size-5' />
          Plan meals
        </Link>
      ) : (
        <Button size='lg' icon={Plus} onClick={addRecipe}>
          Add your first recipe
        </Button>
      )}
    </div>
  )
}
