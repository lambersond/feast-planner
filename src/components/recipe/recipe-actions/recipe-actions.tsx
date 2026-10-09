'use client'

import { useState } from 'react'
import { Check, Copy, Globe, Lock, Pencil, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/common/button'
import { useDeleteRecipe } from '@/hooks/use-delete-recipe'
import { useModals } from '@/hooks/use-modals'
import type { RecipeDetail } from '@/schemas/recipe-schema'

/** Visibility and the author's edit, delete and share actions. */
export function RecipeActions({
  recipe,
  isAuthor,
}: Readonly<{ recipe: RecipeDetail; isAuthor: boolean }>) {
  const router = useRouter()
  const { openModal } = useModals()
  const confirmDelete = useDeleteRecipe()
  const [copied, setCopied] = useState(false)

  const onEdit = () => {
    openModal('RecipeModal', { recipe, onSaved: () => router.refresh() })
  }

  const onDelete = () => {
    confirmDelete(recipe, () => router.push('/my-recipes'))
  }

  const onCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(globalThis.location.href)
      setCopied(true)
    } catch {
      // Clipboard blocked: the address bar still has the link
    }
  }

  return (
    <div className='flex flex-wrap items-center gap-2'>
      {isAuthor && (
        <span className='inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-600 px-3 text-xs font-medium text-slate-300'>
          {recipe.public ? (
            <Globe className='size-3.5 text-sky-300' />
          ) : (
            <Lock className='size-3.5' />
          )}
          {recipe.public ? 'Public' : 'Private'}
        </span>
      )}
      {recipe.public && (
        <Button
          variant='ghost'
          size='sm'
          icon={copied ? Check : Copy}
          onClick={onCopyLink}
        >
          {copied ? 'Link copied' : 'Copy link'}
        </Button>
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
