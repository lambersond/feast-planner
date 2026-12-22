import { useState } from 'react'
import clsx from 'clsx'
import { isSameMeal, mealKey } from '../utils/meals'
import { NextMeal } from './next-meal'
import { useFocusSwipedTo } from './use-focus-swiped-to'
import { cardMeals } from './utils'
import { WIDE_SCREEN } from '@/constants'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useTabSwipe } from '@/hooks/use-tab-swipe'
import type { NextMealCardsProps } from './types'
import type { MealGroup, SwipeSide, UpcomingMeal } from '@/utils/types'

// While a swipe's followed, the meals either side show beside the one
// shown, as tall as it, a page's margins apart
const BESIDE = 'absolute top-0 h-full w-full overflow-hidden'
const SIDES: Record<SwipeSide, string> = {
  before: 'right-[calc(100%+2rem)]',
  after: 'left-[calc(100%+2rem)]',
}

/**
 * The Up next card. On phones, a finger swipes it on to the meals planned
 * after the next, left, and back, right, and past the first or last it
 * stays still. The meals either side of the one shown are only there while
 * a swipe's followed, and focus in the card swiped from goes to the one
 * swiped to.
 */
export function NextMealCards({
  comingUp,
  cooking,
  ...card
}: Readonly<NextMealCardsProps>) {
  // Swiping's for phones, narrower than this, as the recipe's tabs are
  const wide = useMediaQuery(WIDE_SCREEN)
  // The meal swiped to, by its `mealKey`; the next meal until then
  const [key, setKey] = useState<string>()
  const { shown, around } = cardMeals(comingUp, key)
  const shownKey = mealKey(shown)
  const focus = useFocusSwipedTo()
  const swipe = useTabSwipe({
    tabs: around.map(group => mealKey(group)),
    tab: shownKey,
    enabled: !wide,
    stillAtEnds: true,
    onSwipe: swipedTo => {
      focus.landing()
      setKey(swipedTo)
    },
  })

  // Where a meal's card goes: the one shown in place, and while a swipe's
  // followed, those either side beside it. The rest have none
  const placeOf = (group: MealGroup<UpcomingMeal>) => {
    const groupKey = mealKey(group)
    if (groupKey === shownKey) return { className: undefined }
    const side = swipe.shownBeside(groupKey)
    return side && { className: clsx(BESIDE, SIDES[side]) }
  }

  return (
    // On phones, the cards slide under a finger, up to the screen's sides,
    // and the browser keeps scrolling up and down and zooming. Wider, it
    // keeps panning and zooming as it does anywhere
    <div
      ref={focus.ref}
      {...swipe.area}
      className='-mx-4 px-4 sm:-mx-6 sm:px-6 max-md:touch-pan-y max-md:touch-pinch-zoom max-md:overflow-x-clip'
    >
      <div ref={swipe.trackRef} className='relative'>
        {around.map(group => {
          const place = placeOf(group)
          return (
            <div key={mealKey(group)} className={place?.className}>
              {place && (
                <NextMeal
                  {...card}
                  group={group}
                  isNext={isSameMeal(comingUp[0], group)}
                  cooking={cooking.has(mealKey(group))}
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
