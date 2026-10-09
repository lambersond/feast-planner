import { memo } from 'react'
import Delete from '@mui/icons-material/DeleteOutlineOutlined'
import EditIcon from '@mui/icons-material/Edit'
import Public from '@mui/icons-material/Public'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import Image from 'next/image'
import Link from 'next/link'
import { useModals } from '@/hooks/use-modals'
import { useDataApis } from '@/hooks/use-recipes'
import type { RecipeCardProps } from './types'

// TODO: change height & width based on screen size

function _RecipeCard({
  recipe,
  readonly = false,
  onNavigate,
}: Readonly<RecipeCardProps>) {
  const href = `/recipes/${recipe.id}`

  if (!recipe.imageUrl) {
    return (
      <div className='relative bg-slate-800 rounded-xl shadow-xl overflow-hidden w-[360px]'>
        <Info
          recipe={recipe}
          readonly={readonly}
          href={href}
          onNavigate={onNavigate}
        />
      </div>
    )
  }

  return (
    <div className='relative bg-slate-800 rounded-xl shadow-xl overflow-hidden h-[640px] w-[360px]'>
      <Link
        href={href}
        onClick={onNavigate}
        aria-label={recipe.title}
        className='absolute inset-0'
      >
        <Image
          src={recipe.imageUrl}
          alt={recipe.title}
          fill
          sizes='360px'
          style={{ objectFit: 'cover' }}
        />
      </Link>
      <div className='relative'>
        <Info
          recipe={recipe}
          readonly={readonly}
          href={href}
          onNavigate={onNavigate}
        />
      </div>
    </div>
  )
}

const Info = ({
  recipe,
  readonly,
  href,
  onNavigate,
}: RecipeCardProps & { readonly: boolean; href: string }) => {
  const { deleteRecipe } = useDataApis()
  const { openModal } = useModals()

  const handleOnDelete = async () => {
    const res = await fetch(`/api/recipe/${recipe.id}`, {
      credentials: 'include',
      method: 'DELETE',
    })
    if (res.ok) deleteRecipe(recipe.id)
    else console.error('Failed to delete recipe', res.status)
  }

  const onDelete = () => {
    openModal('ConfirmationModal', { onConfirm: handleOnDelete })
  }

  const onEdit = () => {
    openModal('RecipeModal', { recipe })
  }

  return (
    <div
      className='flex flex-row justify-between items-center gap-2 pl-4 pr-1 py-2 bg-black/35'
      style={{ backdropFilter: 'saturate(0.3) blur(2px)' }}
    >
      <Link
        href={href}
        onClick={onNavigate}
        className='min-w-0 text-inherit no-underline hover:underline'
      >
        <Typography variant='h6' className='text-white truncate'>
          {recipe.title}
        </Typography>
      </Link>
      <div className='flex items-center shrink-0'>
        {recipe.public && (
          <Tooltip title='Public: anyone with the link can view it'>
            <Public fontSize='small' className='mx-2 text-sky-400' />
          </Tooltip>
        )}
        {!readonly && (
          <>
            <IconButton
              onClick={onDelete}
              aria-label={`Delete ${recipe.title}`}
            >
              <Delete />
            </IconButton>
            <IconButton onClick={onEdit} aria-label={`Edit ${recipe.title}`}>
              <EditIcon />
            </IconButton>
          </>
        )}
      </div>
    </div>
  )
}

export const RecipeCard = memo(_RecipeCard)
