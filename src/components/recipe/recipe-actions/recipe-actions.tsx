'use client'

import { useEffect, useState } from 'react'
import {
  CalendarPlus,
  Copy,
  Ellipsis,
  Globe,
  Lock,
  Pencil,
  Trash2,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { usePhotoBusy } from '../recipe-details/photo-busy'
import {
  Alert,
  Button,
  buttonStyles,
  LoadingButton,
  Menu,
  type Option,
  Popover,
  usePopover,
} from '@/components/common'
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

type MoreMenuProps = {
  recipe: RecipeDetail
  isAuthor: boolean
  /** While a photo added on the page is saved, for the form to have it. */
  editDisabled: boolean
  onCopy: VoidFunction
  onEdit: VoidFunction
  onDelete: VoidFunction
}

// On phones, everything but Add to plan, under whether the recipe is public
function MoreMenu({
  recipe,
  isAuthor,
  editDisabled,
  onCopy,
  onEdit,
  onDelete,
}: Readonly<MoreMenuProps>) {
  const { setOpen } = usePopover()

  // The menu closes first, and focus goes back to its button
  const then = (action: VoidFunction) => () => {
    setOpen(false)
    action()
  }

  const options: Option[] = [
    ...(recipe.public
      ? [
          {
            label: 'Copy link',
            icon: <Copy className='size-4' />,
            onClick: then(onCopy),
          },
        ]
      : []),
    ...(isAuthor
      ? [
          {
            label: 'Edit',
            icon: <Pencil className='size-4' />,
            disabled: editDisabled,
            onClick: then(onEdit),
          },
          {
            label: 'Delete',
            icon: <Trash2 className='size-4' />,
            color: 'danger' as const,
            divider: true,
            onClick: then(onDelete),
          },
        ]
      : []),
  ]

  // Its author sees whether it's public; anyone else can only copy the link
  if (!isAuthor) return <Menu options={options} />

  return (
    <Menu
      options={[
        {
          key: 'recipe',
          label: recipe.public ? 'Public' : 'Private',
          icon: recipe.public ? (
            <Globe className='size-4' />
          ) : (
            <Lock className='size-4' />
          ),
          showHeader: true,
          options,
        },
      ]}
    />
  )
}

// How long "Link copied" shows, after copying from the menu
const COPIED_FOR_MS = 3000

/**
 * Planning it, visibility, and the author's edit, delete and share actions.
 * On phones, all but Add to plan go in a More menu.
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
  // Edit opens the recipe as the page has it, so waits for a photo being added
  const photoBusy = usePhotoBusy()
  const [planned, setPlanned] = useState<MealTime>()
  const [copied, setCopied] = useState<'copied' | 'failed'>()
  // Only recipes in someone's library, theirs and their household's, can
  // go on a plan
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

  // The menu closes as the link is copied, so the page says it worked
  const onCopy = () => {
    copyPageLink().then(
      () => setCopied('copied'),
      () => setCopied('failed'),
    )
  }

  useEffect(() => {
    if (copied !== 'copied') return
    const timer = setTimeout(() => setCopied(undefined), COPIED_FOR_MS)
    return () => clearTimeout(timer)
  }, [copied])

  return (
    <>
      <div className='flex flex-wrap items-center gap-2.5 pt-1'>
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
          {isAuthor && (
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
          {isAuthor && (
            <>
              <Button
                variant='ghost'
                size='lg'
                icon={Pencil}
                disabled={photoBusy}
                onClick={onEdit}
              >
                Edit
              </Button>
              <Button
                variant='danger-ghost'
                size='lg'
                icon={Trash2}
                onClick={onDelete}
              >
                Delete
              </Button>
            </>
          )}
        </div>
        {(isAuthor || recipe.public) && (
          <div className='md:hidden'>
            <Popover
              asChild
              placement='bottom-end'
              content={
                <MoreMenu
                  recipe={recipe}
                  isAuthor={isAuthor}
                  editDisabled={photoBusy}
                  onCopy={onCopy}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              }
            >
              <button
                type='button'
                aria-label='More for this recipe'
                className='grid size-12 cursor-pointer place-items-center rounded-xl border border-border-dark transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary data-[state=open]:bg-hover'
              >
                <Ellipsis aria-hidden className='size-5' />
              </button>
            </Popover>
          </div>
        )}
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
