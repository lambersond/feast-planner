import clsx from 'clsx'
import { Plus } from 'lucide-react'
import { Button } from '@/components/common'
import { AddedBy } from '@/components/recipe/added-by'
import { RecipePicture } from '@/components/recipe/recipe-picture'
import { detailsOf } from '@/components/recipe/utils/recipe-details-line'
import type { DishRowProps } from './types'

/**
 * One recipe to add to the meal, with how long it takes and its tags, and
 * when given, what the pantry has of it, on a line of its own under the
 * rest, which wraps rather than being cut off.
 */
export function DishRow({
  recipe,
  note,
  pantryNote,
  picked = false,
  adding,
  disabled,
  onAdd,
}: Readonly<DishRowProps>) {
  const details = detailsOf(recipe)

  return (
    <li
      className={clsx(
        'grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl border bg-card p-2 shadow-card',
        picked ? 'border-primary/60' : 'border-border-light',
      )}
    >
      <div
        className={clsx(
          'relative grid size-12 place-items-center overflow-hidden rounded-lg bg-tertiary text-text-tertiary',
          pantryNote && 'row-span-2',
        )}
      >
        <RecipePicture
          src={recipe.imageUrl}
          sizes='48px'
          iconClassName='size-5'
        />
      </div>
      <div className='min-w-0'>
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
      {pantryNote && (
        <p className='col-span-2 text-xs font-medium text-text-primary'>
          {pantryNote}
        </p>
      )}
    </li>
  )
}
