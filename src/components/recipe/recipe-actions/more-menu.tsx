import {
  Copy,
  Ellipsis,
  Globe,
  Lock,
  Pencil,
  Share2,
  Trash2,
} from 'lucide-react'
import { Menu, type Option, Popover, usePopover } from '@/components/common'
import type { MoreMenuProps } from './types'

// The menu's heading for the recipe's author: whether it's public, or why
// it stays private
function statusOf(recipe: MoreMenuProps['recipe'], staysPrivate?: string) {
  if (staysPrivate) {
    return { label: staysPrivate, icon: <Lock className='size-4' /> }
  }
  return recipe.public
    ? { label: 'Public', icon: <Globe className='size-4' /> }
    : { label: 'Private', icon: <Lock className='size-4' /> }
}

// On phones, everything but Add to plan, under whether the recipe is public
function MoreOptions({
  recipe,
  isAuthor,
  canEdit,
  canShare,
  staysPrivate,
  editDisabled,
  onCopy,
  onShare,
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
    ...(canShare
      ? [
          {
            label: 'Share a copy',
            icon: <Share2 className='size-4' />,
            onClick: then(onShare),
          },
        ]
      : []),
    ...(canEdit
      ? [
          {
            label: 'Edit',
            icon: <Pencil className='size-4' />,
            disabled: editDisabled,
            onClick: then(onEdit),
          },
        ]
      : []),
    ...(isAuthor
      ? [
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

  // Its author sees whether it's public; anyone else can only copy the link,
  // share a copy of one they saved, or edit it when it's their household's
  if (!isAuthor) return <Menu options={options} />

  return (
    <Menu
      options={[
        {
          key: 'recipe',
          ...statusOf(recipe, staysPrivate),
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
