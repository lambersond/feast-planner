'use client'

import {
  type KeyboardEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from 'react'
import clsx from 'clsx'
import { useMediaQuery } from '@/hooks/use-media-query'

// Side by side from here; below, one at a time in tabs
const WIDE = '(min-width: 48rem)'

type Tab = 'ingredients' | 'steps'
const TABS: Tab[] = ['ingredients', 'steps']

type RecipeTabsProps = {
  ingredients: ReactNode
  steps: ReactNode
  ingredientCount: number
  /**
   * How many steps there are, or what says how many show, when that depends
   * on a choice made in the browser, as a recipe's way to cook it is.
   */
  stepCount: ReactNode
}

/**
 * A recipe's ingredients and steps. On phones they're two tabs, opening on
 * Ingredients, so the steps don't sit a long scroll away; on larger screens
 * they're side by side. Both come from the server; only the tabs are here.
 */
export function RecipeTabs({
  ingredients,
  steps,
  ingredientCount,
  stepCount,
}: Readonly<RecipeTabsProps>) {
  const id = useId()
  // The page renders as on a phone, then drops the tab roles when it's wide.
  // What shows is up to the styles, so a wide screen never sees the tabs.
  const wide = useMediaQuery(WIDE)
  const [tab, setTab] = useState<Tab>('ingredients')
  const tabs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({})
  const labels: Record<Tab, ReactNode> = {
    ingredients: `Ingredients (${ingredientCount})`,
    steps: <>Steps ({stepCount})</>,
  }
  const panels: Record<Tab, ReactNode> = { ingredients, steps }

  // Arrow keys, Home and End move between the tabs, as tabs do
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = TABS.indexOf(tab)
    const next = {
      ArrowLeft: TABS[(index + TABS.length - 1) % TABS.length],
      ArrowRight: TABS[(index + 1) % TABS.length],
      Home: TABS[0],
      End: TABS.at(-1),
    }[event.key]
    if (!next) return
    event.preventDefault()
    setTab(next)
    tabs.current[next]?.focus()
  }

  return (
    <div className='flex flex-col gap-4 md:flex-row md:flex-wrap md:items-start md:gap-x-16 md:gap-y-12'>
      <div className='sticky top-14 z-10 -mx-4 bg-page px-4 py-2.5 sm:top-16 sm:-mx-6 sm:px-6 md:hidden'>
        <div
          role='tablist'
          aria-label='Recipe'
          className='grid grid-cols-2 gap-1 rounded-2xl bg-card p-1'
        >
          {TABS.map(name => (
            <button
              key={name}
              ref={button => {
                tabs.current[name] = button
              }}
              id={`${id}-${name}-tab`}
              type='button'
              role='tab'
              aria-selected={tab === name}
              aria-controls={`${id}-${name}`}
              tabIndex={tab === name ? 0 : -1}
              onClick={() => setTab(name)}
              onKeyDown={onKeyDown}
              className={clsx(
                'min-h-11 cursor-pointer rounded-xl font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                tab === name
                  ? 'bg-text-primary text-page'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {labels[name]}
            </button>
          ))}
        </div>
      </div>
      {TABS.map(name => (
        <div
          key={name}
          id={`${id}-${name}`}
          role={wide ? undefined : 'tabpanel'}
          aria-labelledby={wide ? undefined : `${id}-${name}-tab`}
          className={clsx(
            tab !== name && 'max-md:hidden',
            name === 'ingredients'
              ? 'md:max-w-105 md:flex-[1_1_20rem]'
              : 'min-w-0 md:flex-[999_1_26rem]',
          )}
        >
          {panels[name]}
        </div>
      ))}
    </div>
  )
}
