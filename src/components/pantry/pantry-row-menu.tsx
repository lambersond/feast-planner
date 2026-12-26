import { CalendarDays, EllipsisVertical, Pin, PinOff } from 'lucide-react'
import { Menu, Popover, usePopover } from '@/components/common'
import type { PantryRowMenuProps } from './types'

function RowActions({ item, onAlways, onDates }: Readonly<PantryRowMenuProps>) {
  const { setOpen } = usePopover()

  // The panel waits for the menu to close and give focus back to its
  // button, so it takes focus from there, and gives it back there when it
  // closes
  const editDates = () => {
    setOpen(false)
    setTimeout(() => onDates(item))
  }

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
        {
          label: 'Edit dates',
          icon: <CalendarDays className='size-4' />,
          onClick: editDates,
          className: 'min-h-11',
        },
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
 * A pantry row's More menu: Edit dates, for the day it was stored and the
 * day it expires; and Always have, for salt, oil and the like, so meals
 * don't flag them, and turning it off again. Its button is as big as a
 * finger needs each way.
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
