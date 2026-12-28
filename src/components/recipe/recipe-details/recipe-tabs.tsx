'use client'

import { type ReactNode, useId, useState } from 'react'
import clsx from 'clsx'
import {
  panelId,
  SegmentedTabs,
  tabId,
} from '@/components/common/segmented-tabs'
import { WIDE_SCREEN } from '@/constants'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useTabSwipe } from '@/hooks/use-tab-swipe'
import type { RecipeTabsProps, Tab } from './types'
import type { SwipeSide } from '@/utils/types'

const TABS: Tab[] = ['ingredients', 'steps']

// While a swipe's followed, the tabs either side show beside the one shown,
// as tall as it, a page's margins apart
const BESIDE =
  'max-md:absolute max-md:top-0 max-md:h-full max-md:w-full max-md:overflow-hidden'
const SIDES: Record<SwipeSide, string> = {
  before: 'max-md:right-[calc(100%+2rem)]',
  after: 'max-md:left-[calc(100%+2rem)]',
}

/**
 * A recipe's ingredients and steps. On phones they're two tabs, opening on
 * Ingredients, so the steps don't sit a long scroll away, and a finger
 * swipes between them; on larger screens they're side by side. Both come
 * from the server; only the tabs are here.
 */
export function RecipeTabs({
  ingredients,
  steps,
  ingredientCount,
  stepCount,
}: Readonly<RecipeTabsProps>) {
  const id = useId()
  // Side by side when the screen's wide; narrower, one at a time in tabs.
  // The page renders as on a phone, then drops the tab roles when it's wide.
  // What shows is up to the styles, so a wide screen never sees the tabs.
  const wide = useMediaQuery(WIDE_SCREEN)
  const [tab, setTab] = useState<Tab>('ingredients')
  const labels: Record<Tab, ReactNode> = {
    ingredients: `Ingredients (${ingredientCount})`,
    steps: <>Steps ({stepCount})</>,
  }
  const panels: Record<Tab, ReactNode> = { ingredients, steps }
  // A swipe shows its tab as choosing it does
  const swipe = useTabSwipe({
    tabs: TABS,
    tab,
    enabled: !wide,
    onSwipe: setTab,
  })

  // On phones, the tab shown, and those beside it while a swipe's followed
  const shownAs = (name: Tab) => {
    if (name === tab) return
    const side = swipe.shownBeside(name)
    return side ? [BESIDE, SIDES[side]] : 'max-md:hidden'
  }

  return (
    <div className='flex flex-col gap-4 md:flex-row md:flex-wrap md:items-start md:gap-x-16 md:gap-y-12'>
      {/* Pinned under the app bar, and under what the page pins there,
          as tall as its --pinned-height says, such as a meal's dish tabs */}
      <div className='sticky top-[calc(3.5rem+var(--pinned-height,0rem))] z-10 -mx-4 bg-page px-4 py-2.5 sm:top-[calc(4rem+var(--pinned-height,0rem))] sm:-mx-6 sm:px-6 md:hidden'>
        <SegmentedTabs
          label='Recipe'
          id={id}
          tabs={TABS}
          labels={labels}
          chosen={tab}
          onChoose={setTab}
        />
      </div>
      {/* On phones, the panels slide under a finger, up to the screen's
          sides, and the browser keeps scrolling up and down and zooming.
          Wider, they're laid out as if these weren't here */}
      <div
        {...swipe.area}
        className='-mx-4 touch-pan-y touch-pinch-zoom overflow-x-clip px-4 sm:-mx-6 sm:px-6 md:contents'
      >
        <div ref={swipe.trackRef} className='relative md:contents'>
          {/* Beside the steps, the ingredients keep about 24rem and the
              steps take the rest. Where the steps don't fit beside them,
              each has a row of its own, the whole width */}
          {TABS.map(name => (
            <div
              key={name}
              id={panelId(id, name)}
              role={wide ? undefined : 'tabpanel'}
              aria-labelledby={wide ? undefined : tabId(id, name)}
              className={clsx(
                shownAs(name),
                name === 'ingredients'
                  ? 'md:flex-[1_1_24rem]'
                  : 'min-w-0 md:flex-[999_1_26rem]',
              )}
            >
              {panels[name]}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
