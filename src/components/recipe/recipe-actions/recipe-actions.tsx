'use client'

import { Copy, Globe, Lock, Pencil, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Button, buttonStyles, LoadingButton } from '@/components/common'
import { useDeleteRecipe } from '@/hooks/use-delete-recipe'
import { useModals } from '@/hooks/use-modals'
import type { RecipeDetail } from '@/schemas/recipe-schema'

// Throws when the clipboard is blocked, so the button doesn't claim success
function copyPageLink() {
  return navigator.clipboard.writeText(globalThis.location.href)
}

/** Visibility and the author's edit, delete and share actions. */
export function RecipeActions({
  recipe,
  isAuthor,
}: Readonly<{ recipe: RecipeDetail; isAuthor: boolean }>) {
  const router = useRouter()
  const { openModal } = useModals()
  const confirmDelete = useDeleteRecipe()

  const onEdit = () => {
    openModal('RecipeModal', { recipe, onSaved: () => router.refresh() })
  }

  const onDelete = () => {
    confirmDelete(recipe, () => router.push('/my-recipes'))
  }

  return (
    <div className='flex flex-wrap items-center gap-2'>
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
  )
}
