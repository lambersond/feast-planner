import clsx from 'clsx'
import { Plus } from 'lucide-react'
import { Button } from '@/components/common'
import { AddedBy } from '@/components/recipe/added-by'
import { RecipePicture } from '@/components/recipe/recipe-picture'
import { detailsOf } from '@/components/recipe/utils/recipe-details-line'
import type { DishRowProps } from './types'

/** One recipe to add to the meal, with how long it takes and its tags. */
export function DishRow({
  recipe,
  note,
  picked = false,
  adding,
  disabled,
  onAdd,
}: Readonly<DishRowProps>) {
  const details = detailsOf(recipe)

  return (
    <li
      className={clsx(
        'flex items-center gap-3 rounded-xl border bg-card p-2 shadow-card',
        picked ? 'border-primary/60' : 'border-border-light',
      )}
    >
      <div className='relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-tertiary text-text-tertiary'>
        <RecipePicture
          src={recipe.imageUrl}
          sizes='48px'
          iconClassName='size-5'
        />
      </div>
      <div className='min-w-0 flex-1'>
        <p className='line-clamp-2 font-medium text-text-primary'>
          {recipe.title}
        </p>
        <AddedBy addedBy={recipe.addedBy} />
        {details && (
          <p className='mt-0.5 truncate text-xs text-text-secondary'>
            {details}
          </p>
        )}
        {note && <p className='text-xs text-text-secondary'>{note}</p>}
      </div>
      <Button
        variant='secondary'
        size='sm'
        icon={Plus}
        loading={adding}
        disabled={disabled}
        aria-label={`Add ${recipe.title}`}
        onClick={onAdd}
      >
        Add
      </Button>
    </li>
  )
}
