import clsx from 'clsx'
import { Star } from 'lucide-react'
import { useTabRow } from './use-tab-row'
import { showsAsMain } from '@/utils/main-dish'
import { tabForKey } from '@/utils/tab-keys'
import type { DishTabsProps, RowEdges } from './types'
import type { KeyboardEvent } from 'react'

// Where the row scrolls sideways, an end with more tabs past it fades out
const FADES: Record<RowEdges, string> = {
  start:
    'max-lg:[mask-image:linear-gradient(to_left,#000_calc(100%_-_3rem),transparent)]',
  end: 'max-lg:[mask-image:linear-gradient(to_right,#000_calc(100%_-_3rem),transparent)]',
  both: 'max-lg:[mask-image:linear-gradient(to_right,transparent,#000_3rem,#000_calc(100%_-_3rem),transparent)]',
}

/**
 * A meal's dishes as tabs, its main dish first and starred, pinned under
 * the app bar as the page scrolls. On phones and tablets they're one row,
 * dragged sideways, fading at an end with more past it, with the tab chosen
 * kept in view; on a computer they wrap. Arrow keys, Home and End move
 * between them, as tabs do.
 */
export function DishTabs({
  dishes,
  chosenId,
  label,
  panelId,
  tabId,
  tabRef,
  pinnedRef,
  onChoose,
}: Readonly<DishTabsProps>) {
  const ids = dishes.map(dish => dish.id)
  const { rowRef, edges, onScroll } = useTabRow(`${chosenId}:${ids.join(',')}`)

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = tabForKey(ids, chosenId, event.key)
    if (next === undefined) return
    event.preventDefault()
    onChoose(next, true)
  }

  return (
    // As tall as --pinned-height says below lg, where it's one row, so
    // what's pinned under it goes just under it
    <div
      ref={pinnedRef}
      className='sticky top-14 z-20 -mx-4 flex items-center border-b border-border-light bg-page max-lg:h-(--pinned-height) sm:top-16 sm:-mx-6 lg:mx-0 lg:py-3 print:hidden'
    >
      <div
        ref={rowRef}
        role='tablist'
        aria-label={label}
        onScroll={onScroll}
        className={clsx(
          'relative flex w-full gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:px-6 lg:flex-wrap lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden',
          edges && FADES[edges],
        )}
      >
        {dishes.map(dish => {
          const chosen = dish.id === chosenId
          return (
            <button
              key={dish.id}
              ref={tab => tabRef(dish.id, tab)}
              id={tabId(dish.id)}
              type='button'
              role='tab'
              aria-selected={chosen}
              aria-controls={chosen ? panelId : undefined}
              tabIndex={chosen ? 0 : -1}
              onClick={() => onChoose(dish.id)}
              onKeyDown={onKeyDown}
              className={clsx(
                'inline-flex min-h-11 max-w-58 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[0.9375rem] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:max-w-none lg:px-4.5 lg:text-base',
                chosen
                  ? 'border-text-primary bg-text-primary text-page'
                  : 'border-border-light bg-card text-text-primary hover:border-border-dark',
              )}
            >
              {showsAsMain(dish, dishes) && (
                <>
                  <Star
                    aria-hidden
                    className={clsx(
                      'size-4 shrink-0 fill-current',
                      !chosen && 'text-primary',
                    )}
                  />
                  <span className='sr-only'>Main dish: </span>
                </>
              )}
              <span className='truncate lg:whitespace-normal'>
                {dish.title}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
