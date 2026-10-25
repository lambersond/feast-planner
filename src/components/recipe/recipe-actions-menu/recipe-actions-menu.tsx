import clsx from 'clsx'
import { CalendarPlus, Ellipsis, Pencil, Trash2 } from 'lucide-react'
import { isAnotherMembers } from '../added-by'
import { Menu, type Option, Popover, usePopover } from '@/components/common'
import { useDeleteRecipe } from '@/hooks/use-delete-recipe'
import { useModals } from '@/hooks/use-modals'
import type { RecipeSummary } from '@/schemas/recipe-schema'

type RecipeActionsMenuProps = {
  recipe: RecipeSummary
  /** Styles for the button that opens it, which differ on a photo. */
  className?: string
}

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
  // Another member's recipe is theirs to change: anyone can plan with it
  const authorActions: Option[] = isAnotherMembers(recipe)
    ? []
    : [
        {
          label: 'Edit',
          icon: <Pencil className='size-4' />,
          onClick: then(() => openModal('RecipeModal', { recipe })),
        },
        {
          label: 'Delete',
          icon: <Trash2 className='size-4' />,
          color: 'danger',
          divider: true,
          onClick: then(() => confirmDelete(recipe)),
        },
      ]

  return <Menu options={[addToPlan, ...authorActions]} />
}

/**
 * A recipe's More menu, for the card and the row: add it to the plan, and
 * edit or delete it when it isn't another household member's.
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
