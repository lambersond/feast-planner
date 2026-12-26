import { EllipsisVertical, Pin, PinOff } from 'lucide-react'
import { Menu, Popover, usePopover } from '@/components/common'
import type { PantryRowMenuProps } from './types'

function RowActions({ item, onAlways }: Readonly<PantryRowMenuProps>) {
  const { setOpen } = usePopover()

  // The menu closes first, and focus goes back to its button, as the row
  // stays
  const toggleAlways = () => {
    setOpen(false)
    void onAlways(item.id, !item.always)
  }

  // As big as a finger needs
  return (
    <Menu
      options={[
        item.always
          ? {
              label: 'Turn off Always have',
              icon: <PinOff className='size-4' />,
              onClick: toggleAlways,
              className: 'min-h-11',
            }
          : {
              label: 'Always have',
              icon: <Pin className='size-4' />,
              onClick: toggleAlways,
              className: 'min-h-11',
            },
      ]}
    />
  )
}

/**
 * A pantry row's More menu: Always have, for salt, oil and the like, so
 * meals don't flag them, and turning it off again. Its button is as big as
 * a finger needs each way.
 */
export function PantryRowMenu(props: Readonly<PantryRowMenuProps>) {
  return (
    <Popover asChild placement='bottom-end' content={<RowActions {...props} />}>
      <button
        type='button'
        aria-label={`More for ${props.item.name}`}
        className='grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-text-secondary transition-colors hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary data-[state=open]:bg-hover'
      >
        <EllipsisVertical aria-hidden className='size-5' />
      </button>
    </Popover>
  )
}
