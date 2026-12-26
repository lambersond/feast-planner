import { useId } from 'react'
import { Button } from '../button'
import type { TickListProps } from './types'

/**
 * Things to tick, a row each, as they're given: a checkbox named by the
 * row's label, with its note, when it has one, under it, describing it.
 * What's ticked is the caller's to keep (useTicks). The whole row ticks
 * it, at least 44 px tall. Above the rows, Tick all, or Untick all once
 * all are, when it's given `onTickAll`.
 */
export function TickList({
  rows,
  ticked,
  onToggle,
  label,
  allTicked,
  onTickAll,
}: Readonly<TickListProps>) {
  const id = useId()

  return (
    <>
      {onTickAll && (
        <Button variant='ghost' onClick={onTickAll} className='self-start'>
          {allTicked ? 'Untick all' : 'Tick all'}
        </Button>
      )}
      <ul
        aria-label={label}
        className='divide-y divide-border-light rounded-2xl bg-card px-3.5 sm:px-4'
      >
        {rows.map((row, index) => {
          const labelId = `${id}-${index}-label`
          const noteId = `${id}-${index}-note`
          return (
            <li key={row.id}>
              <label className='flex min-h-13 cursor-pointer items-center gap-3.5 py-1.5'>
                {/* Named by the label alone, so the note is read after it */}
                <input
                  type='checkbox'
                  checked={ticked.includes(row.id)}
                  onChange={() => onToggle(row.id)}
                  aria-labelledby={labelId}
                  aria-describedby={row.note ? noteId : undefined}
                  className='size-5.5 shrink-0 cursor-pointer accent-primary'
                />
                {/* Labels can be long without a space */}
                <span className='flex min-w-0 flex-1 flex-col leading-snug wrap-anywhere'>
                  <span id={labelId} className='text-[1.0625rem] font-semibold'>
                    {row.label}
                  </span>
                  {row.note && (
                    <span
                      id={noteId}
                      className='text-[0.8125rem] text-text-tertiary'
                    >
                      {row.note}
                    </span>
                  )}
                </span>
              </label>
            </li>
          )
        })}
      </ul>
    </>
  )
}
