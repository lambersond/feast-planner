import { type KeyboardEvent, type MouseEvent, useEffect, useId } from 'react'
import clsx from 'clsx'
import { CalendarClock, CalendarX, Star } from 'lucide-react'
import { menuItemAfter } from './utils'
import { usePopover } from '@/components/common'
import type { DishMenuItemsProps } from './types'

// As the app's other menus have them, 44 px tall to tap
const ITEM =
  'flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-3 text-md outline-none hover:bg-hover focus-visible:bg-hover'

// The arrow keys move between the menu's items, round from the ends, and
// Home and End to the first and last
function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLElement>('[role=menuitem]'),
  ]
  const at = items.indexOf(event.target as HTMLElement)
  const next = menuItemAfter(event.key, at, items.length)
  if (next === undefined) return
  event.preventDefault()
  items[next].focus()
}

// The browser's own menu stays shut over it, as when Windows opens that on
// the menu key coming up, after the key going down opened this one
const keepBrowserMenuShut = (event: MouseEvent) => {
  event.preventDefault()
}

/**
 * A dish's menu: its name and meal, which name the menu, then Make main
 * dish when it can be, Move… and Remove from plan. The menu closes as an
 * item is chosen, and the arrow keys move between them.
 */
export function DishMenuItems({
  heading,
  onMove,
  onRemove,
  onMakeMain,
}: Readonly<DishMenuItemsProps>) {
  const { setOpen, setLabelId } = usePopover()
  const headingId = useId()

  useEffect(() => {
    setLabelId(headingId)
    return () => setLabelId(undefined)
  }, [headingId, setLabelId])

  const then = (action: VoidFunction) => () => {
    setOpen(false)
    action()
  }

  return (
    <div
      className='flex max-w-[calc(100vw-2rem)] min-w-56 flex-col overflow-hidden rounded-lg border border-border-light bg-paper shadow-md'
      onKeyDown={moveFocus}
      onContextMenu={keepBrowserMenuShut}
    >
      {/* Read as the menu's name, rather than again in it */}
      <p
        id={headingId}
        aria-hidden
        className='border-b border-border-light bg-card px-3 py-2 text-sm font-semibold text-text-secondary wrap-anywhere'
      >
        {heading}
      </p>
      {onMakeMain && (
        <button
          type='button'
          role='menuitem'
          onClick={then(onMakeMain)}
          className={clsx(ITEM, 'text-text-primary/80 hover:text-text-primary')}
        >
          Make main dish
          <Star aria-hidden className='size-4' />
        </button>
      )}
      <button
        type='button'
        role='menuitem'
        onClick={then(onMove)}
        className={clsx(ITEM, 'text-text-primary/80 hover:text-text-primary')}
      >
        Move…
        <CalendarClock aria-hidden className='size-4' />
      </button>
      <button
        type='button'
        role='menuitem'
        onClick={then(onRemove)}
        className={clsx(
          ITEM,
          'border-t border-border-light text-danger hover:bg-danger/10 focus-visible:bg-danger/10',
        )}
      >
        Remove from plan
        <CalendarX aria-hidden className='size-4' />
      </button>
    </div>
  )
}
