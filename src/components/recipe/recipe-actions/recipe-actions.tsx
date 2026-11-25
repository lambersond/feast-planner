'use client'

import { useState } from 'react'
import {
  CalendarPlus,
  Copy,
  Globe,
  Lock,
  Pencil,
  Printer,
  Share2,
  Trash2,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useDeleteRecipe } from '../hooks/use-delete-recipe'
import { usePhotoBusy } from '../hooks/use-photo-busy'
import { usePrintRecipe } from '../hooks/use-print-recipe'
import { StaysPrivate } from '../stays-private'
import { canEdit, canShare, whyPrivate } from '../utils/recipe-access'
import { MoreMenu } from './more-menu'
import { useCopyLink } from './use-copy-link'
import { copyPageLink } from './utils'
import { Alert, Button, buttonStyles, LoadingButton } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import { useRecipes } from '@/hooks/use-recipes'
import { mealPhrase } from '@/utils/meal-schedule'
import type { RecipeActionsProps } from './types'
import type { MealTime } from '@/utils/types'

/**
 * Planning it, visibility, and what can be done with it: copying its link
 * when it's public, sharing a copy of it for its author, or anyone who
 * saved it public, printing it for anyone who can see it, editing it for
 * its author and their household, and deleting it for its author, after
 * whatever else the page it's on offers. On phones, all but Add to plan and
 * that go in a More menu.
 */
export function RecipeActions({
  recipe,
  isAuthor,
  children,
}: Readonly<RecipeActionsProps>) {
  const router = useRouter()
  const { openModal } = useModals()
  const confirmDelete = useDeleteRecipe()
  const recipes = useRecipes()
  const now = useNow()
  // Edit opens the recipe as the page has it, so waits for a photo being added
  const photoBusy = usePhotoBusy()
  const [planned, setPlanned] = useState<MealTime>()
  const { copied, onCopy } = useCopyLink()
  const print = usePrintRecipe()
  // Only recipes in someone's library, theirs and their household's, can
  // go on a plan
  const saved = recipes.some(own => own.id === recipe.id)
  const editable = canEdit(recipe)
  const shareable = canShare(recipe, saved)
  // Where its author would see whether it's public
  const staysPrivate = whyPrivate(recipe)

  const onPlan = () => {
    setPlanned(undefined)
    openModal('AddToPlanModal', {
      recipe: { id: recipe.id, title: recipe.title, tags: recipe.tags },
      onAdded: setPlanned,
    })
  }

  const onShare = () => {
    openModal('ShareModal', { recipe: { id: recipe.id, title: recipe.title } })
  }

  const onEdit = () => {
    openModal('RecipeModal', { recipe, onSaved: () => router.refresh() })
  }

  const onDelete = () => {
    confirmDelete(recipe, () => router.push('/my-recipes'))
  }

  return (
    <>
      <div className='flex flex-wrap items-center gap-2.5 pt-1'>
        {children && <div className='flex max-md:basis-full'>{children}</div>}
        {saved && (
          <Button
            size='lg'
            icon={CalendarPlus}
            onClick={onPlan}
            className='max-md:flex-1'
          >
            Add to plan
          </Button>
        )}
        <div className='hidden md:contents'>
          {isAuthor && staysPrivate && <StaysPrivate details={staysPrivate} />}
          {isAuthor && !staysPrivate && (
            // A status, so a chip rather than something to press
            <span className='inline-flex h-9 items-center gap-1.5 rounded-full bg-tertiary px-3.5 text-sm font-semibold text-text-secondary'>
              {recipe.public ? (
                <Globe aria-hidden className='size-4 text-primary' />
              ) : (
                <Lock aria-hidden className='size-4' />
              )}
              {recipe.public ? 'Public' : 'Private'}
            </span>
          )}
          {recipe.public && (
            <LoadingButton
              hasEdit
              type='button'
              Icon={<Copy className='size-5' />}
              loadedText='Link copied'
              loadingIconClasses='size-5'
              onClick={copyPageLink}
              className={buttonStyles({ variant: 'ghost', size: 'lg' })}
            >
              Copy link
            </LoadingButton>
          )}
          {shareable && (
            <Button variant='ghost' size='lg' icon={Share2} onClick={onShare}>
              Share
            </Button>
          )}
          <Button variant='ghost' size='lg' icon={Printer} onClick={print}>
            Print
          </Button>
          {editable && (
            <Button
              variant='ghost'
              size='lg'
              icon={Pencil}
              disabled={photoBusy}
              onClick={onEdit}
            >
              Edit
            </Button>
          )}
          {isAuthor && (
            <Button
              variant='danger-ghost'
              size='lg'
              icon={Trash2}
              onClick={onDelete}
            >
              Delete
            </Button>
          )}
        </div>
        {/* Everyone can print it, so there's always something in it */}
        <div className='md:hidden'>
          <MoreMenu
            recipe={recipe}
            isAuthor={isAuthor}
            canEdit={editable}
            canShare={shareable}
            staysPrivate={staysPrivate}
            editDisabled={photoBusy}
            onCopy={onCopy}
            onShare={onShare}
            onPrint={print}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        </div>
      </div>
      <p
        aria-live='polite'
        className='text-sm text-text-secondary empty:sr-only'
      >
        {copied === 'copied' && 'Link copied.'}
        {copied === 'failed' &&
          'Your browser didn’t let Feast Planner copy the link.'}
      </p>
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
