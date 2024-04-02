import { type MouseEventHandler, memo } from 'react'
import EditIcon from '@mui/icons-material/Edit'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import Image from 'next/image'
import Link from 'next/link'
import type { RecipeCardProps } from './types'

// TODO: change height & width based on screen size

function _RecipeCard({ recipe, onEdit, readonly = false }: Readonly<RecipeCardProps>) {
  if (!recipe.sourceUrl && !recipe.imageUrl) {
    return (
      <div className='relative bg-slate-800 rounded-xl shadow-xl overflow-hidden w-[360px]'>
        <Info title={recipe.title} readonly={readonly} onClick={onEdit} />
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
        <Info title={recipe.title} readonly={readonly} onClick={onEdit} />
      </div>
    </div>
  )
}

const Info = ({
  title,
  readonly,
  onClick,
}: {
  title: string
  readonly: boolean
  onClick?: MouseEventHandler<HTMLButtonElement>
}) => {
  return (
    <div
      className='flex flex-row justify-between items-center px-4 py-2 bg-black/50'
      style={{ backdropFilter: 'saturate(0.5) blur(8px)' }}
    >
      <Typography variant='h6' className='text-white'>
        {title}
      </Typography>
      {readonly ? null : (
        <IconButton onClick={onClick}>
          <EditIcon />
        </IconButton>
      )}
    </div>
  )
}

export const RecipeCard = memo(_RecipeCard)
