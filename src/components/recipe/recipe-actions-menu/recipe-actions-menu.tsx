import clsx from 'clsx'
import { CalendarPlus, Ellipsis, Pencil, Share2, Trash2 } from 'lucide-react'
import { useDeleteRecipe } from '../hooks/use-delete-recipe'
import { canEdit, canShare, isMaker } from '../utils/recipe-access'
import { Menu, type Option, Popover, usePopover } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import type { RecipeActionsMenuProps } from './types'
import type { RecipeSummary } from '@/schemas/types'

function Actions({ recipe }: Readonly<{ recipe: RecipeSummary }>) {
  const { setOpen } = usePopover()
  const { openModal } = useModals()
  const confirmDelete = useDeleteRecipe()

  // The menu closes first, so the modal opens over the page
  const then = (action: VoidFunction) => () => {
    setOpen(false)
    action()
  }

  const addToPlan: Option = {
    label: 'Add to plan',
    icon: <CalendarPlus className='size-4' />,
    onClick: then(() =>
      openModal('AddToPlanModal', {
        recipe: { id: recipe.id, title: recipe.title, tags: recipe.tags },
      }),
    ),
  }
  const share: Option = {
    label: 'Share a copy',
    icon: <Share2 className='size-4' />,
    onClick: then(() =>
      openModal('ShareModal', {
        recipe: { id: recipe.id, title: recipe.title },
      }),
    ),
  }
  const edit: Option = {
    label: 'Edit',
    icon: <Pencil className='size-4' />,
    onClick: then(() => openModal('RecipeModal', { recipe })),
  }
  const remove: Option = {
    label: 'Delete',
    icon: <Trash2 className='size-4' />,
    color: 'danger',
    divider: true,
    onClick: then(() => confirmDelete(recipe)),
  }
  // Anyone can plan with it. Its maker's household can edit it, but only its
  // maker can delete it. Each recipe here is in the library
  const options = [
    addToPlan,
    ...(canShare(recipe, true) ? [share] : []),
    ...(canEdit(recipe) ? [edit] : []),
    ...(isMaker(recipe) ? [remove] : []),
  ]

  return <Menu options={options} />
}

/**
 * A recipe's More menu, for the card and the row: add it to the plan, share
 * a copy of it when they made it or saved it public, edit it when it's the
 * person's or their household's, and delete it when they made it.
 */
export function RecipeActionsMenu({
  recipe,
  className,
}: Readonly<RecipeActionsMenuProps>) {
  return (
    <Popover
      asChild
      placement='bottom-end'
      content={<Actions recipe={recipe} />}
    >
      <button
        type='button'
        aria-label={`More for ${recipe.title}`}
        className={clsx(
          'grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          className,
        )}
      >
        <Ellipsis aria-hidden className='size-5' />
      </button>
    </Popover>
  )
}
