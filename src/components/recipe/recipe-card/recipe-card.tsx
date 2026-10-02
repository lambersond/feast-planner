import assert from 'assert'
import { memo } from 'react'
import Delete from '@mui/icons-material/DeleteOutlineOutlined'
import EditIcon from '@mui/icons-material/Edit'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import Image from 'next/image'
import Link from 'next/link'
import { useModals } from '@/hooks/use-modals'
import { useDataApis } from '@/hooks/use-recipes'
import type { RecipeCardProps } from './types'
import type { Recipe } from '@/generated/prisma/browser'

// TODO: change height & width based on screen size

function _RecipeCard({ recipe, readonly = false }: Readonly<RecipeCardProps>) {
  if (!recipe.sourceUrl && !recipe.imageUrl) {
    return (
      <div className='relative bg-slate-800 rounded-xl shadow-xl overflow-hidden w-[360px]'>
        <Info title={recipe.title} readonly={readonly} recipe={recipe} />
      </div>
    )
  }

  return (
    <div className='relative bg-slate-800 rounded-xl shadow-xl overflow-hidden h-[640px] w-[360px]'>
      <Link href={recipe.sourceUrl as string} passHref>
        <Image
          src={recipe.imageUrl as string}
          alt={recipe.title}
          fill
          style={{ objectFit: 'cover' }}
        />
      </Link>
      <div className='relative'>
        <Info title={recipe.title} readonly={readonly} recipe={recipe} />
      </div>
    </div>
  )
}

const Info = ({
  title,
  readonly,
  recipe,
}: {
  title: string
  readonly: boolean
  recipe?: Recipe
}) => {
  const { deleteRecipe } = useDataApis()
  const { openModal } = useModals()

  const onDelete = () => {
    const handleOnDelete = async () => {
      if (!recipe?.id) return
      const res = await fetch('/api/recipe/' + recipe?.id, {
        credentials: 'include',
        method: 'DELETE',
        headers: {
          'content-type': 'application/json',
        },
      })
      assert(res.ok, 'Failed to delete recipe')
      deleteRecipe(recipe?.id)
    }

    openModal('ConfirmationModal', { onConfirm: handleOnDelete })
  }

  const onEdit = () => {
    openModal('RecipeModal', { recipe })
  }

  return (
    <div
      className='flex flex-row justify-between items-center pl-4 pr-1 py-2 bg-black/35'
      style={{ backdropFilter: 'saturate(0.3) blur(2px)' }}
    >
      <Typography variant='h6' className='text-white'>
        {title}
      </Typography>
      {readonly ? null : (
        <div className='flex items-center'>
          <IconButton onClick={onDelete}>
            <Delete />
          </IconButton>
          <IconButton onClick={onEdit}>
            <EditIcon />
          </IconButton>
        </div>
      )}
    </div>
  )
}

export const RecipeCard = memo(_RecipeCard)
