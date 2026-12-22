import { WeekDayMeals } from './week-day-meals'
import { WeekDayStrip } from './week-day-strip'
import { WeekGrid } from './week-grid'
import { WIDE_SCREEN } from '@/constants'
import { useMediaQuery } from '@/hooks/use-media-query'
import type { WeekViewProps } from './types'

// The grid needs the width of a laptop; tablets, from WIDE_SCREEN, get the
// days as a list, and phones a row of day buttons
const GRID = '(min-width: 64rem)'

/** The week's meals, laid out for the screen they're on. */
export function WeekView({
  days,
  mealsOn,
  today,
  ...actions
}: Readonly<WeekViewProps>) {
  const grid = useMediaQuery(GRID)
  const list = useMediaQuery(WIDE_SCREEN)
  const week = { days, mealsOn, today }

  if (grid) return <WeekGrid {...actions} {...week} />
  if (list) {
    return (
      <ol className='grid grid-cols-2 gap-x-6 gap-y-8'>
        {days.map(date => (
          <li key={date}>
            <WeekDayMeals {...actions} date={date} meals={mealsOn(date)} />
          </li>
        ))}
      </ol>
    )
  }
  // A new week opens on its own day
  return <WeekDayStrip key={days[0]} {...actions} {...week} />
}
