import { useId } from 'react'
import { mealKey } from '../utils/meals'
import { AskedMeal } from './asked-meal'
import type { MealsToMarkProps } from './types'

/**
 * The meals of the days just gone that nobody marked cooked, asking whether
 * they were: each can be marked cooked, or taken off the plan.
 */
export function MealsToMark({
  groups,
  ...actions
}: Readonly<MealsToMarkProps>) {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className='flex flex-col gap-1 rounded-2xl border border-border-light bg-card px-4 pt-4 pb-1 sm:px-5'
    >
      <h2 id={headingId} className='font-display text-xl'>
        Did you cook these?
      </h2>
      <ul className='divide-y divide-border-light'>
        {groups.map(group => (
          <AskedMeal {...actions} key={mealKey(group)} group={group} />
        ))}
      </ul>
    </section>
  )
}
