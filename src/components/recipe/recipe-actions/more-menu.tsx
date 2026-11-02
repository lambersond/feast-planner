import {
  Copy,
  Ellipsis,
  Globe,
  Lock,
  Pencil,
  Printer,
  Share2,
  Trash2,
} from 'lucide-react'
import { STAYS_PRIVATE_LABEL } from '../utils/recipe-access'
import { Menu, type Option, Popover, usePopover } from '@/components/common'
import type { MoreMenuProps } from './types'

// The menu's heading for the recipe's author: whether it's public, or
// "Imported" when it stays private, with why for screen readers. A button
// for why would take the menu's first focus, and a tap on its tooltip,
// outside the menu, would close the menu
function statusOf(recipe: MoreMenuProps['recipe'], staysPrivate?: string) {
  if (staysPrivate) {
    return {
      label: STAYS_PRIVATE_LABEL,
      icon: (
        <>
          <span className='sr-only'>{staysPrivate}</span>
          <Lock className='size-4' />
        </>
      ),
    }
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
  onPrint,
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
            label: 'Share',
            icon: <Share2 className='size-4' />,
            onClick: then(onShare),
          },
        ]
      : []),
    {
      label: 'Print',
      icon: <Printer className='size-4' />,
      onClick: then(onPrint),
    },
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
  // share a copy of one they saved, print it, or edit it when it's their
  // household's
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
