import { useId, useState } from 'react'
import clsx from 'clsx'
import { MealFilters } from './meal-filters'
import { PlanSummary } from './plan-summary'
import { ScheduleFields } from './schedule-fields'
import type { PlannerSettingsProps } from './types'

/**
 * What to pick: how many meals, for which meals of which days, how much the
 * pantry counts, and with which tags, then `children` to pick them. On
 * phones the settings fold into a summary, and show when asked for.
 */
export function PlannerSettings({
  plan,
  pantryEmpty,
  tags,
  exclude,
  allTags,
  start,
  days,
  now,
  onChange,
  children,
}: Readonly<PlannerSettingsProps>) {
  const [settingsShown, setSettingsShown] = useState(false)
  const settingsHeadingId = useId()
  const settingsId = useId()

  return (
    <section
      aria-labelledby={settingsHeadingId}
      className='flex flex-col gap-5 rounded-3xl border border-border-light bg-card p-5 shadow-card sm:p-6 lg:sticky lg:top-24 lg:w-96 lg:shrink-0'
    >
      <h2 id={settingsHeadingId} className='font-display text-2xl'>
        What to pick
      </h2>
      <PlanSummary
        plan={plan}
        tags={tags}
        exclude={exclude}
        start={start}
        now={now}
        expanded={settingsShown}
        controls={settingsId}
        onToggle={() => setSettingsShown(shown => !shown)}
      />
      {/* Always shown on large screens; on phones, when asked for */}
      <div id={settingsId} className={clsx(!settingsShown && 'max-lg:hidden')}>
        <MealFilters
          plan={plan}
          pantryEmpty={pantryEmpty}
          tags={tags}
          exclude={exclude}
          allTags={allTags}
          schedule={
            <ScheduleFields
              slots={plan.slots}
              start={start}
              days={days}
              now={now}
              onChange={onChange}
            />
          }
          onChange={onChange}
        />
      </div>

      {children}
    </section>
  )
}
