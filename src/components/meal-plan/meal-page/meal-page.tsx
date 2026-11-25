'use client'

import { useId } from 'react'
import clsx from 'clsx'
import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { ChosenDish } from './chosen-dish'
import { DishTabs } from './dish-tabs'
import { useMealPage } from './use-meal-page'
import { useNowInBrowser } from './use-now-in-browser'
import { dishAfter, mealDetails } from './utils'
import { Alert } from '@/components/common'
import {
  CookingMode,
  PreloadedPhotos,
} from '@/components/recipe/recipe-details'
import { showsAsMain } from '@/utils/main-dish'
import { mealPhrase, mealWhen, SLOT_LABELS } from '@/utils/meal-schedule'
import type { MealPageProps } from './types'
import type { MealPageFrom } from '@/utils/types'

// Where the page goes back to, as it was opened from there
const BACK: Record<MealPageFrom, { href: string; label: string }> = {
  week: { href: '/week', label: 'Week' },
  plan: { href: '/', label: 'Meal plan' },
}

/**
 * A meal's page: its dishes as tabs, main dish first, and the one chosen
 * shown in full, as its recipe's page shows it, with a way on to the next
 * and, of several, to make it the main dish. A meal of one dish shows it
 * without tabs. The other dishes' photos load once the page has, so
 * choosing one shows it at once, and they're saved with the page offline.
 * Cooking mode stays on from dish to dish.
 */
export function MealPage(props: Readonly<MealPageProps>) {
  const { time, meal } = props
  const id = useId()
  const now = useNowInBrowser()
  const page = useMealPage(props)
  const { dishes, chosen } = page
  const several = dishes.length > 1
  const back = BACK[page.from]
  const panelId = `${id}-panel`
  const tabId = (dishId: number) => `${id}-tab-${dishId}`
  const next = dishAfter(dishes, chosen.id)
  const otherPhotos = dishes.flatMap(dish =>
    dish.id !== chosen.id && dish.recipe?.imageUrl
      ? [dish.recipe.imageUrl]
      : [],
  )

  return (
    // Below lg, the tabs are one row, as tall as this, which what's pinned
    // under them reads
    <div
      className={clsx(
        'flex w-full max-w-6xl flex-col',
        several && 'max-lg:[--pinned-height:4rem]',
      )}
    >
      <div className='flex flex-col items-start gap-1 pt-2 pb-4 md:pt-6 md:pb-6 print:hidden'>
        <Link
          href={back.href}
          className='-ml-1 inline-flex min-h-11 items-center gap-1 rounded-lg pr-2 font-semibold text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
        >
          <ChevronLeft aria-hidden className='size-5' />
          {back.label}
        </Link>
        {/* The server can't say when today is where the person is, so
            until the browser does, the meal goes by its kind and day */}
        <h1 className='font-display text-[1.75rem] leading-tight text-balance md:text-[2.5rem]'>
          {now ? mealWhen(time, now) : SLOT_LABELS[time.slot]}
        </h1>
        <p className='text-[0.9375rem] text-text-secondary md:text-base'>
          {mealDetails(time.date, dishes.length, meal.justYou)}
        </p>
      </div>

      {several && (
        <DishTabs
          dishes={dishes}
          chosenId={chosen.id}
          label={`Dishes for ${now ? mealPhrase(time, now) : time.slot}`}
          panelId={panelId}
          tabId={tabId}
          tabRef={page.tabRef}
          pinnedRef={page.pinnedRef}
          onChoose={page.choose}
        />
      )}
      {page.error && (
        <Alert tone='error' className='mt-4 print:hidden'>
          {page.error}
        </Alert>
      )}

      <div
        ref={page.panelRef}
        id={panelId}
        role={several ? 'tabpanel' : undefined}
        aria-labelledby={several ? tabId(chosen.id) : undefined}
      >
        {/* Each dish starts afresh, on its ingredients, as its page does */}
        <ChosenDish
          key={chosen.id}
          dish={chosen}
          several={several}
          main={showsAsMain(chosen, dishes)}
          next={next}
          making={page.making}
          onMakeMain={page.makeMain}
          onNext={() => next && page.choose(next.dish.id, true)}
        />
      </div>

      <p role='status' className='sr-only'>
        {page.status}
      </p>
      <PreloadedPhotos srcs={otherPhotos} />
      <CookingMode signedIn />
    </div>
  )
}
