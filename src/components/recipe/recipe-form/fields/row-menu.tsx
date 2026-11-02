import {
  ArrowDown,
  ArrowUp,
  BetweenHorizontalEnd,
  BetweenHorizontalStart,
  Ellipsis,
  type LucideIcon,
} from 'lucide-react'
import { flushSync } from 'react-dom'
import { Menu, type Option, Popover, usePopover } from '@/components/common'
import type { RowMenuProps } from './types'

function RowActions({
  noun,
  onAddAbove,
  onAddBelow,
  onMoveUp,
  onMoveDown,
}: Readonly<Omit<RowMenuProps, 'label'>>) {
  const { setOpen } = usePopover()

  // The menu closes first, and focus goes back to its button, which moves
  // with the row
  const then = (action: VoidFunction) => () => {
    setOpen(false)
    action()
  }
  // The row's added first, moving focus into it, so the menu then closes
  // without taking focus back
  const thenInNew = (action: VoidFunction) => () => {
    flushSync(action)
    setOpen(false)
  }

  // An item for each thing the row can do
  const item = (
    label: string,
    Icon: LucideIcon,
    action: VoidFunction | undefined,
    close = then,
  ): Option[] =>
    action
      ? [{ label, icon: <Icon className='size-4' />, onClick: close(action) }]
      : []

  return (
    <Menu
      options={[
        ...item(
          `Add ${noun.one} above`,
          BetweenHorizontalStart,
          onAddAbove,
          thenInNew,
        ),
        ...item(
          `Add ${noun.one} below`,
          BetweenHorizontalEnd,
          onAddBelow,
          thenInNew,
        ),
        ...item('Move up', ArrowUp, onMoveUp),
        ...item('Move down', ArrowDown, onMoveDown),
      ]}
    />
  )
}

/** A row's More menu: add a row above or below it, or move it up or down. */
export function RowMenu({ label, ...actions }: Readonly<RowMenuProps>) {
  return (
    <Popover
      asChild
      placement='bottom-end'
      content={<RowActions {...actions} />}
    >
      <button
        type='button'
        aria-label={label}
        className='grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-text-secondary transition-colors hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary data-[state=open]:bg-hover'
      >
        <Ellipsis aria-hidden className='size-5' />
      </button>
    </Popover>
  )
}
