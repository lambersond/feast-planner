'use client'

import { useNumberIncrementor } from './use-number-incrementor'
import type { NumberIncrementorProps } from './types'

const STEP_BUTTON_CLASSES =
  'size-8 flex items-center justify-center bg-tertiary border-none cursor-pointer text-text-secondary text-base font-medium transition-all duration-200 select-none hover:bg-paper hover:text-text-primary active:bg-text-secondary active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:bg-tertiary disabled:text-text-secondary disabled:hover:bg-tertiary disabled:hover:text-text-secondary'

export function NumberIncrementor({
  defaultValue = 0,
  value: controlledValue,
  onChange,
  min = Number.NEGATIVE_INFINITY,
  max = Number.POSITIVE_INFINITY,
  id,
  decrementLabel = 'Decrease',
  incrementLabel = 'Increase',
}: Readonly<NumberIncrementorProps>) {
  const { value, text, decrement, increment, onTextChange, showValue } =
    useNumberIncrementor({
      defaultValue,
      value: controlledValue,
      onChange,
      min,
      max,
    })

  return (
    <div
      className=' w-fit flex items-center border border-border-light rounded-md overflow-hidden bg-paper
        focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10'
    >
      <button
        type='button'
        aria-label={decrementLabel}
        disabled={value <= min}
        onClick={decrement}
        className={STEP_BUTTON_CLASSES}
      >
        -
      </button>
      <input
        id={id}
        type='number'
        inputMode='numeric'
        min={Number.isFinite(min) ? min : undefined}
        max={Number.isFinite(max) ? max : undefined}
        value={text}
        onBlur={showValue}
        className='
          w-8 h-8 border-none text-center text-sm text-text-primary bg-paper
          outline-none font-medium
          [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0
          [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-inner-spin-button]:m-0
          [&[type=number]]:[-moz-appearance:textfield]
        '
        onChange={onTextChange}
      />
      <button
        type='button'
        aria-label={incrementLabel}
        disabled={value >= max}
        onClick={increment}
        className={STEP_BUTTON_CLASSES}
      >
        +
      </button>
    </div>
  )
}
