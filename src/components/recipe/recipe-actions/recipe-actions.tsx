'use client'

import { useState } from 'react'
import ContentCopy from '@mui/icons-material/ContentCopy'
import Delete from '@mui/icons-material/DeleteOutlineOutlined'
import Edit from '@mui/icons-material/Edit'
import Lock from '@mui/icons-material/Lock'
import Public from '@mui/icons-material/Public'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import { useRouter } from 'next/navigation'
import { useModals } from '@/hooks/use-modals'
import { useDataApis } from '@/hooks/use-recipes'
import type { RecipeDetail } from '@/schemas/recipe-schema'

/** Visibility and the author's edit, delete and share actions. */
export function RecipeActions({
  recipe,
  isAuthor,
}: Readonly<{ recipe: RecipeDetail; isAuthor: boolean }>) {
  const router = useRouter()
  const { openModal } = useModals()
  const { deleteRecipe } = useDataApis()
  const [copied, setCopied] = useState(false)

  const onEdit = () => {
    openModal('RecipeModal', { recipe, onSaved: () => router.refresh() })
  }

  const onDelete = () => {
    openModal('ConfirmationModal', {
      onConfirm: async () => {
        const res = await fetch(`/api/recipe/${recipe.id}`, {
          method: 'DELETE',
          credentials: 'include',
        })
        if (!res.ok) return
        deleteRecipe(recipe.id)
        router.push('/my-recipes')
      },
    })
  }

  const onCopyLink = async () => {
    await navigator.clipboard.writeText(globalThis.location.href)
    setCopied(true)
  }

  return (
    <div className='flex flex-wrap items-center gap-2'>
      {isAuthor && (
        <Chip
          size='small'
          variant='outlined'
          icon={recipe.public ? <Public /> : <Lock />}
          label={recipe.public ? 'Public' : 'Private'}
        />
      )}
      {recipe.public && (
        <Button size='small' startIcon={<ContentCopy />} onClick={onCopyLink}>
          {copied ? 'Link copied' : 'Copy link'}
        </Button>
      )}
      {isAuthor && (
        <>
          <Button size='small' startIcon={<Edit />} onClick={onEdit}>
            Edit
          </Button>
          <Button
            size='small'
            color='error'
            startIcon={<Delete />}
            onClick={onDelete}
          >
            Delete
          </Button>
        </>
      )}
    </div>
  )
}
