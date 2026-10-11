'use client'

import { useState } from 'react'
import { CalendarPlus, Copy, Globe, Lock, Pencil, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Alert, Button, buttonStyles, LoadingButton } from '@/components/common'
import { useDeleteRecipe } from '@/hooks/use-delete-recipe'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import { useRecipes } from '@/hooks/use-recipes'
import { type MealTime, mealWhen } from '@/utils/meal-schedule'
import type { RecipeDetail } from '@/schemas/recipe-schema'

// Throws when the clipboard is blocked, so the button doesn't claim success
function copyPageLink() {
  return navigator.clipboard.writeText(globalThis.location.href)
}

// Such as "dinner tonight", to go in the middle of a sentence
function mealPhrase(time: MealTime, now: Date) {
  const when = mealWhen(time, now)
  return when.charAt(0).toLowerCase() + when.slice(1)
}

/**
 * Planning it, visibility, and the author's edit, delete and share actions.
 */
export function RecipeActions({
  recipe,
  isAuthor,
}: Readonly<{ recipe: RecipeDetail; isAuthor: boolean }>) {
  const router = useRouter()
  const { openModal } = useModals()
  const confirmDelete = useDeleteRecipe()
  const recipes = useRecipes()
  const now = useNow()
  const [planned, setPlanned] = useState<MealTime>()
  // Only recipes someone has saved can go on their plan
  const saved = recipes.some(own => own.id === recipe.id)

  const onPlan = () => {
    setPlanned(undefined)
    openModal('AddToPlanModal', {
      recipe: { id: recipe.id, title: recipe.title, tags: recipe.tags },
      onAdded: setPlanned,
    })
  }

  const onEdit = () => {
    openModal('RecipeModal', { recipe, onSaved: () => router.refresh() })
  }

  const onDelete = () => {
    confirmDelete(recipe, () => router.push('/my-recipes'))
  }

  return (
    <>
      <div className='flex flex-wrap items-center gap-2'>
        {saved && (
          <Button
            variant='secondary'
            size='sm'
            icon={CalendarPlus}
            onClick={onPlan}
          >
            Add to plan
          </Button>
        )}
        {isAuthor && (
          <span className='inline-flex h-8 items-center gap-1.5 rounded-full border border-border-light px-3 text-xs font-medium text-text-secondary'>
            {recipe.public ? (
              <Globe className='size-3.5 text-primary' />
            ) : (
              <Lock className='size-3.5' />
            )}
            {recipe.public ? 'Public' : 'Private'}
          </span>
        )}
        {recipe.public && (
          <LoadingButton
            hasEdit
            type='button'
            Icon={<Copy className='size-4' />}
            loadedText='Link copied'
            loadingIconClasses='size-4'
            onClick={copyPageLink}
            className={buttonStyles({ variant: 'ghost', size: 'sm' })}
          >
            Copy link
          </LoadingButton>
        )}
        {isAuthor && (
          <>
            <Button variant='ghost' size='sm' icon={Pencil} onClick={onEdit}>
              Edit
            </Button>
            <Button
              variant='danger-ghost'
              size='sm'
              icon={Trash2}
              onClick={onDelete}
            >
              Delete
            </Button>
          </>
        )}
      </div>
      {planned && (
        <Alert
          tone='success'
          action={
            <Link
              href='/'
              className={buttonStyles({ variant: 'secondary', size: 'sm' })}
            >
              See your meal plan
            </Link>
          }
        >
          {`Added to ${mealPhrase(planned, now)}.`}
        </Alert>
      )}
    </>
  )
}
