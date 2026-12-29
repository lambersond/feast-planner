import { filtersPhrase, fromPhrase, mealsPhrase } from './utils/phrases'
import { Button } from '@/components/common'
import type { PlanSummaryProps } from './types'

/**
 * On phones, what the planner will pick in a line or two, such as "5
 * dinners from Sat, Oct 17", with a button that shows the settings to
 * change it. Larger screens always show the settings, so it's hidden there.
 */
export function PlanSummary({
  plan,
  tags,
  exclude,
  start,
  now,
  expanded,
  controls,
  onToggle,
}: Readonly<PlanSummaryProps>) {
  return (
    <div className='-mt-2 flex items-start justify-between gap-3 lg:hidden'>
      {expanded ? (
        <span />
      ) : (
        <div className='min-w-0'>
          <p className='font-display text-xl leading-snug'>
            {`${mealsPhrase(plan)} ${fromPhrase(start, now)}`}
          </p>
          <p className='text-sm text-text-secondary'>
            {filtersPhrase(tags, exclude, plan.match, plan.pantry)}
          </p>
        </div>
      )}
      <Button
        variant='ghost'
        aria-expanded={expanded}
        aria-controls={controls}
        onClick={onToggle}
        className='-mr-2 shrink-0'
      >
        {expanded ? 'Done' : 'Change'}
      </Button>
    </div>
  )
}
