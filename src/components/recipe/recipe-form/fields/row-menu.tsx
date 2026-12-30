import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  BetweenHorizontalEnd,
  BetweenHorizontalStart,
  EllipsisVertical,
  Heading,
  type LucideIcon,
  Sparkles,
  Trash2,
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
  onStartSection,
  onAddSwap,
  onSwapIdeas,
  onRemove,
}: Readonly<Omit<RowMenuProps, 'label'>>) {
  const { setOpen } = usePopover()

  // The menu closes first, and focus goes back to its button, which moves
  // with the row. A row removed takes its button with it, so its list moves
  // focus on instead.
  const then = (action: VoidFunction) => () => {
    setOpen(false)
    action()
  }
  // The row, heading or swap's added first, or swap ideas opened, moving
  // focus into it, so the menu then closes without taking focus back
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
    look: Pick<Option, 'color' | 'divider'> = {},
  ): Option[] =>
    action
      ? [
          {
            label,
            icon: <Icon className='size-4' />,
            onClick: close(action),
            ...look,
          },
        ]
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
        ...item('Start a section here', Heading, onStartSection, thenInNew),
        ...item('Add a swap', ArrowLeftRight, onAddSwap, thenInNew),
        ...item('Swap ideas', Sparkles, onSwapIdeas, thenInNew),
        ...item('Move up', ArrowUp, onMoveUp),
        ...item('Move down', ArrowDown, onMoveDown),
        ...item(`Remove ${noun.one}`, Trash2, onRemove, then, {
          color: 'danger',
          divider: true,
        }),
      ]}
    />
  )
}

/**
 * A row's More menu: add a row above or below it, start a section there,
 * add a swap, open swap ideas, move it up or down, or remove it. Its button
 * is as tall as a finger needs, and narrow.
 */
export function RowMenu({ label, ...actions }: Readonly<RowMenuProps>) {
  return (
    <Popover
      asChild
      placement='bottom-end'
      content={<RowActions {...actions} />}
    >
      <button
        type='button'
        // Where focus goes once a row's removed
        data-row-menu
        aria-label={label}
        className='grid h-11 w-8 shrink-0 cursor-pointer place-items-center rounded-xl text-text-secondary transition-colors hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary data-[state=open]:bg-hover'
      >
        <EllipsisVertical aria-hidden className='size-5' />
      </button>
    </Popover>
  )
}
