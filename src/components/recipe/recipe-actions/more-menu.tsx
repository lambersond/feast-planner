import { Copy, Ellipsis, Globe, Lock, Pencil, Trash2 } from 'lucide-react'
import { Menu, type Option, Popover, usePopover } from '@/components/common'
import type { MoreMenuProps } from './types'

// On phones, everything but Add to plan, under whether the recipe is public
function MoreOptions({
  recipe,
  isAuthor,
  editDisabled,
  onCopy,
  onEdit,
  onDelete,
}: Readonly<MoreMenuProps>) {
  const { setOpen } = usePopover()

  // The menu closes first, and focus goes back to its button
  const then = (action: VoidFunction) => () => {
    setOpen(false)
    action()
  }

  const options: Option[] = [
    ...(recipe.public
      ? [
          {
            label: 'Copy link',
            icon: <Copy className='size-4' />,
            onClick: then(onCopy),
          },
        ]
      : []),
    ...(isAuthor
      ? [
          {
            label: 'Edit',
            icon: <Pencil className='size-4' />,
            disabled: editDisabled,
            onClick: then(onEdit),
          },
          {
            label: 'Delete',
            icon: <Trash2 className='size-4' />,
            color: 'danger' as const,
            divider: true,
            onClick: then(onDelete),
          },
        ]
      : []),
  ]

  // Its author sees whether it's public; anyone else can only copy the link
  if (!isAuthor) return <Menu options={options} />

  return (
    <Menu
      options={[
        {
          key: 'recipe',
          label: recipe.public ? 'Public' : 'Private',
          icon: recipe.public ? (
            <Globe className='size-4' />
          ) : (
            <Lock className='size-4' />
          ),
          showHeader: true,
          options,
        },
      ]}
    />
  )
}

/** The More button on phones, with the recipe's other actions in its menu. */
export function MoreMenu(props: Readonly<MoreMenuProps>) {
  return (
    <Popover
      asChild
      placement='bottom-end'
      content={<MoreOptions {...props} />}
    >
      <button
        type='button'
        aria-label='More for this recipe'
        className='grid size-12 cursor-pointer place-items-center rounded-xl border border-border-dark transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary data-[state=open]:bg-hover'
      >
        <Ellipsis aria-hidden className='size-5' />
      </button>
    </Popover>
  )
}
