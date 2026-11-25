import { useId } from 'react'
import clsx from 'clsx'
import Link from 'next/link'
import { DishMenuItems } from './dish-menu-items'
import { useDishMenuGesture } from './use-dish-menu-gesture'
import { noteDishMenuOpened } from './use-dish-menu-opened'
import { Popover } from '@/components/common'
import type { DishMenuProps } from './types'

/**
 * A dish not marked cooked, linked to its meal's page or its recipe, with a
 * menu to make it its meal's main dish where it can be, move it or take it
 * off the plan: opened with a right-click, a long press, Shift+F10 or the
 * menu key. It's anchored to the dish, and Escape closes it, focus going
 * back to the dish. A tap, a click or Enter still follows the link.
 */
export function DishMenu({
  dish,
  href,
  main,
  heading,
  busy,
  className,
  onMove,
  onRemove,
  onMakeMain,
}: Readonly<DishMenuProps>) {
  const { open, setOpen, handlers } = useDishMenuGesture({ busy })
  const helpId = useId()
  const items = onMakeMain
    ? 'Make main dish, Move and Remove'
    : 'Move and Remove'

  // Noted as the menu closes, not as it opens: the hint going moves the
  // week, which under a finger still held would put the click that ends the
  // long press on another dish
  const changeOpen = (next: boolean) => {
    if (!next && open) noteDishMenuOpened()
    setOpen(next)
  }

  // Once the menu has handed focus back to the dish, so the dialog that
  // opens takes it from there, and gives it back on Cancel
  const move = () => {
    setTimeout(() => onMove(dish))
  }

  return (
    <>
      <Popover
        asChild
        trigger='contextmenu'
        role='menu'
        placement='bottom-start'
        open={open}
        onOpenChange={changeOpen}
        content={
          <DishMenuItems
            heading={heading}
            onMove={move}
            onRemove={() => onRemove(dish)}
            onMakeMain={onMakeMain && (() => onMakeMain(dish))}
          />
        }
      >
        {/* Held, it shows neither the browser's link preview nor a
            selection, so the menu is all that opens */}
        <Link
          href={href}
          aria-describedby={helpId}
          data-dish={dish.id}
          className={clsx(
            className,
            'select-none [-webkit-touch-callout:none]',
          )}
          {...handlers}
        >
          {dish.recipe.title}
          {main && <span className='sr-only'>, main dish</span>}
        </Link>
      </Popover>
      <span id={helpId} hidden>
        {`Long-press, right-click or press Shift+F10 for ${items}`}
      </span>
    </>
  )
}
