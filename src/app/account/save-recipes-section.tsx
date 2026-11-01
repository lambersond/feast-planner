'use client'

import { useId } from 'react'
import { CARD } from './styles'
import { BookmarkletSetup } from '@/components/recipe/bookmarklet'

/** How to save recipes from sites that aren't Feast Planner. */
export function SaveRecipesSection() {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className={CARD}>
      <h2 id={headingId} className='text-xl font-bold'>
        Save recipes from any site
      </h2>
      <BookmarkletSetup headingLevel={3} />
    </section>
  )
}
