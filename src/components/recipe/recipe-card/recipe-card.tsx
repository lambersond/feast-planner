import { memo } from 'react'
import { Clock, CookingPot, Globe, Pencil, Trash2 } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { IconButton } from '@/components/common/button'
import { useDeleteRecipe } from '@/hooks/use-delete-recipe'
import { useModals } from '@/hooks/use-modals'
import { formatMinutes, totalMinutes } from '@/utils/format-minutes'
import type { RecipeCardProps } from './types'

const MAX_TAGS = 3

function _RecipeCard({
  recipe,
  readonly = false,
  onNavigate,
  eager = false,
}: Readonly<RecipeCardProps>) {
  const { openModal } = useModals()
  const confirmDelete = useDeleteRecipe()
  const time = formatMinutes(totalMinutes(recipe))
  const extraTags = recipe.tags.length - MAX_TAGS

  return (
    <article className='group relative flex w-full flex-col overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-800 shadow-lg transition-colors hover:border-slate-600'>
      <div className='relative grid aspect-4/3 place-items-center overflow-hidden bg-slate-700/40 text-slate-500'>
        {recipe.imageUrl ? (
          <Image
            src={recipe.imageUrl}
            alt=''
            fill
            loading={eager ? 'eager' : 'lazy'}
            sizes='(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw'
            className='object-cover transition-transform duration-300 group-hover:scale-105'
          />
        ) : (
          <CookingPot className='size-12' />
        )}
        {recipe.public && (
          <span className='absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-slate-950/70 px-2 py-0.5 text-xs font-medium text-sky-200 backdrop-blur-sm'>
            <Globe className='size-3' />
            Public
          </span>
        )}
      </div>

      <div className='flex flex-1 flex-col gap-2 p-4'>
        <h2 className='line-clamp-2 leading-snug font-semibold text-slate-50'>
          {/* The link covers the whole card */}
          <Link
            href={`/recipes/${recipe.id}`}
            onClick={onNavigate}
            className='after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-sky-400'
          >
            {recipe.title}
          </Link>
        </h2>
        {(time || recipe.sourceName) && (
          <p className='flex min-w-0 items-center gap-3 text-xs text-slate-400'>
            {time && (
              <span className='inline-flex shrink-0 items-center gap-1'>
                <Clock className='size-3.5' />
                {time}
              </span>
            )}
            {recipe.sourceName && (
              <span className='truncate'>{recipe.sourceName}</span>
            )}
          </p>
        )}
        {recipe.tags.length > 0 && (
          <ul aria-label='Tags' className='mt-auto flex flex-wrap gap-1.5 pt-1'>
            {recipe.tags.slice(0, MAX_TAGS).map(tag => (
              <li
                key={tag}
                className='rounded-full bg-slate-700/70 px-2 py-0.5 text-xs text-slate-300'
              >
                {tag}
              </li>
            ))}
            {extraTags > 0 && (
              <li className='px-1 py-0.5 text-xs text-slate-400'>
                +{extraTags} more
              </li>
            )}
          </ul>
        )}
      </div>

      {!readonly && (
        <div className='absolute top-2 right-2 flex gap-1'>
          <IconButton
            label={`Edit ${recipe.title}`}
            icon={Pencil}
            variant='overlay'
            size='sm'
            onClick={() => openModal('RecipeModal', { recipe })}
          />
          <IconButton
            label={`Delete ${recipe.title}`}
            icon={Trash2}
            variant='overlay'
            size='sm'
            onClick={() => confirmDelete(recipe)}
          />
        </div>
      )}
    </article>
  )
}

export const RecipeCard = memo(_RecipeCard)
