import clsx from 'clsx'
import { CircleAlert } from 'lucide-react'
import { expiryState } from '@/utils/pantry-items'
import { datesLine } from '@/utils/pantry-messages'
import type { DatesLineProps } from './types'

/**
 * The one date a pantry row shows under its name: when it expires, or else
 * when it was stored. Near or past its expiry date, it's bold, with the
 * warning icon. Nothing shows when the day it was stored isn't known.
 */
export function DatesLine({ item, today }: Readonly<DatesLineProps>) {
  const said = datesLine(item, today)
  if (!said) return
  const near = expiryState(item.expiresOn, today) !== undefined

  return (
    <span
      className={clsx(
        'flex items-center gap-1.5 text-[0.8125rem]',
        near ? 'font-semibold text-text-primary' : 'text-text-tertiary',
      )}
    >
      <span className='sr-only'>, </span>
      {near && (
        <CircleAlert aria-hidden className='size-3.5 shrink-0 text-warning' />
      )}
      {said}
    </span>
  )
}
