import { WifiOff } from 'lucide-react'
import { NewIdeas } from './new-ideas'
import { NoRecipes } from './no-recipes'
import { SuggestionGroups } from './suggestion-groups'
import { Button, Spinner } from '@/components/common'
import {
  CHECKING_PANTRY,
  PANTRY_OFFLINE,
  WHAT_YOU_CAN_MAKE,
} from '@/components/pantry-suggestions/constants'
import { PANTRY_NOT_CHECKED } from '@/utils/pantry-api'
import type { WhatYouCanMakeProps } from './types'

// What it says in place of recipes, when that's all it says
const SAID = {
  empty:
    'Add what you have at home, and the recipes you can make show up here.',
  none: 'None of your recipes use what’s in your pantry yet.',
}

const BOX = 'rounded-2xl bg-card px-4 py-4 text-text-secondary'

/**
 * What you can make: the recipes in the library that use what's in the
 * pantry, the ones with everything at home first, then those missing a
 * few things, each with Have it and Plan it; or one quiet line while
 * they're checked, or why they can't be, or what to do first. Under the
 * recipes, or under none qualifying, it offers new ideas from the person's
 * own AI. Its heading is what a link to /pantry#what-you-can-make focuses.
 * On a phone it's a tab, which names it, so its heading's only for screen
 * readers there.
 */
export function WhatYouCanMake({
  state,
  groups,
  notes,
  ideas,
  household,
  headingRef,
  onRetry,
  onHaveIt,
  onSay,
}: Readonly<WhatYouCanMakeProps>) {
  return (
    <section
      aria-labelledby={WHAT_YOU_CAN_MAKE}
      className='flex flex-col gap-4'
    >
      <div className='flex flex-col gap-1'>
        <h2
          id={WHAT_YOU_CAN_MAKE}
          ref={headingRef}
          tabIndex={-1}
          className='text-xl font-semibold outline-none max-lg:sr-only'
        >
          What you can make
        </h2>
        <p className='text-text-secondary'>
          {household
            ? 'Your household’s recipes, by how much of each is in its pantry.'
            : 'Your recipes, by how much of each is in your pantry.'}
        </p>
      </div>

      {state === 'loading' && (
        <p
          role='status'
          className='flex items-center gap-2 text-sm text-text-secondary'
        >
          <Spinner className='size-3.5' />
          {CHECKING_PANTRY}
        </p>
      )}

      {state === 'offline' && (
        <p className={`flex items-start gap-2 ${BOX}`}>
          <WifiOff aria-hidden className='mt-1 size-4 shrink-0' />
          {PANTRY_OFFLINE}
        </p>
      )}

      {state === 'error' && (
        <div className={`flex flex-col items-start gap-3 ${BOX}`}>
          <p>{PANTRY_NOT_CHECKED}</p>
          <Button variant='secondary' onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}

      {(state === 'empty' || state === 'none') && (
        <p className={BOX}>{SAID[state]}</p>
      )}

      {state === 'no-recipes' && (
        <div className={`flex flex-col items-start gap-3 ${BOX}`}>
          <NoRecipes />
        </div>
      )}

      {state === 'ready' && (
        <SuggestionGroups
          groups={groups}
          notes={notes}
          headingRef={headingRef}
          onHaveIt={onHaveIt}
          onSay={onSay}
        />
      )}

      {(state === 'ready' || state === 'none') && <NewIdeas {...ideas} />}
    </section>
  )
}
