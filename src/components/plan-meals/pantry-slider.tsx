import { type ChangeEvent, useId, useRef } from 'react'
import clsx from 'clsx'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { PANTRY_EMPTY, PANTRY_STOPS } from './constants'
import { PANTRY_STRENGTHS } from '@/constants'
import { pantryHref } from '@/utils/pantry-page'
import type { PantrySliderProps, PantryStrength } from './types'

// The last stop's place on the slider, as the first's is 0
const LAST = PANTRY_STRENGTHS.length - 1

// The thumb is 28px wide and travels the track less its width, so a stop
// `share` of the way along is this far from the track's start
const along = (share: number) => `calc(14px + (100% - 28px) * ${share})`

// The native slider over the track drawn below it: only its thumb shows, in
// the primary colour with a ring of the page's, in a row a finger can hit
const RANGE = clsx(
  'absolute inset-0 h-11 w-full cursor-pointer appearance-none rounded-xl bg-transparent',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
  'disabled:cursor-not-allowed',
  '[&::-webkit-slider-runnable-track]:h-11 [&::-webkit-slider-runnable-track]:bg-transparent',
  '[&::-webkit-slider-thumb]:mt-2 [&::-webkit-slider-thumb]:box-border [&::-webkit-slider-thumb]:size-7',
  '[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full',
  '[&::-webkit-slider-thumb]:border-3 [&::-webkit-slider-thumb]:border-page',
  '[&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-[0_1px_3px_rgb(0_0_0/0.45)]',
  '[&::-moz-range-track]:h-11 [&::-moz-range-track]:bg-transparent',
  '[&::-moz-range-thumb]:box-border [&::-moz-range-thumb]:size-7 [&::-moz-range-thumb]:rounded-full',
  '[&::-moz-range-thumb]:border-3 [&::-moz-range-thumb]:border-page [&::-moz-range-thumb]:bg-primary',
)
const BAR = 'absolute top-1/2 left-0 h-1.5 -translate-y-1/2 rounded-full'
const TICK = 'absolute top-1/2 size-2.5 -translate-1/2 rounded-full'
const NAME =
  'absolute top-0 flex min-h-11 min-w-11 items-center px-1 text-sm whitespace-nowrap disabled:cursor-not-allowed'

// The first stop's name starts with the track and the last's ends with it;
// the others sit centred under their stops
function namePlace(index: number) {
  if (index === 0) return { className: 'left-0 justify-start' }
  if (index === LAST) return { className: 'right-0 justify-end' }
  return {
    className: '-translate-x-1/2 justify-center',
    style: { left: along(index / LAST) },
  }
}

/**
 * How much the pantry counts as meals are picked, on a slider of four
 * stops, from Not at all to A lot, with what the stop does under it. Each
 * stop's name sets it too, for a pointer. With nothing in the pantry to
 * count, it sits at Not at all and can't be moved, and leads to the pantry.
 */
export function PantrySlider({
  value,
  empty,
  onChange,
}: Readonly<PantrySliderProps>) {
  const id = useId()
  const slider = useRef<HTMLInputElement>(null)
  const at = PANTRY_STRENGTHS.indexOf(value)

  const slide = (event: ChangeEvent<HTMLInputElement>) => {
    const stop = PANTRY_STRENGTHS[Number(event.target.value)]
    if (stop) onChange(stop)
  }

  // The slider stays what's focused, as it's what says the stop aloud
  const choose = (stop: PantryStrength) => {
    onChange(stop)
    slider.current?.focus()
  }

  return (
    <div className='flex flex-col'>
      <label
        htmlFor={`${id}-slider`}
        className='text-sm font-semibold text-text-primary'
      >
        How much your pantry counts
      </label>
      <div className={clsx(empty && 'opacity-50')}>
        <div className='relative mt-1 h-11'>
          <span aria-hidden className={clsx(BAR, 'right-0 bg-tertiary')} />
          <span
            aria-hidden
            className={clsx(BAR, 'bg-primary')}
            style={{ width: along(at / LAST) }}
          />
          {PANTRY_STRENGTHS.map((stop, index) => (
            <span
              key={stop}
              aria-hidden
              className={clsx(
                TICK,
                index <= at ? 'bg-primary' : 'bg-border-dark',
              )}
              style={{ left: along(index / LAST) }}
            />
          ))}
          <input
            ref={slider}
            id={`${id}-slider`}
            type='range'
            min={0}
            max={LAST}
            step={1}
            value={at}
            aria-valuetext={PANTRY_STOPS[value].name}
            aria-describedby={`${id}-help`}
            disabled={empty}
            onChange={slide}
            className={RANGE}
          />
        </div>
        <div className='relative h-11'>
          {PANTRY_STRENGTHS.map((stop, index) => {
            const place = namePlace(index)
            return (
              <button
                key={stop}
                type='button'
                tabIndex={-1}
                aria-hidden
                disabled={empty}
                onClick={() => choose(stop)}
                className={clsx(
                  NAME,
                  place.className,
                  index === at
                    ? 'font-bold text-text-primary'
                    : 'font-medium text-text-secondary',
                )}
                style={place.style}
              >
                {PANTRY_STOPS[stop].name}
              </button>
            )
          })}
        </div>
      </div>
      <p id={`${id}-help`} className='text-sm text-text-secondary'>
        {empty ? PANTRY_EMPTY : PANTRY_STOPS[value].help}
      </p>
      {empty && (
        <Link
          href={pantryHref('planner')}
          className='inline-flex min-h-11 items-center gap-1 self-start rounded-lg font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary'
        >
          Go to pantry
          <ChevronRight aria-hidden className='size-4' />
        </Link>
      )}
    </div>
  )
}
