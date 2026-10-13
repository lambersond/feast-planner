'use client'

import { useState } from 'react'
import type { NumberIncrementorProps } from './types'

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
  const [internalValue, setInternalValue] = useState(defaultValue)

  const isControlled = controlledValue !== undefined
  const value = isControlled ? controlledValue : internalValue

  // What's in the box, which can be empty while a new number is typed
  const [text, setText] = useState(String(value))
  const [shownValue, setShownValue] = useState(value)
  if (value !== shownValue) {
    setShownValue(value)
    setText(String(value))
  }

  const updateValue = (next: number) => {
    const clamped = Math.min(Math.max(next, min), max)
    if (!isControlled) setInternalValue(clamped)
    setText(String(clamped))
    onChange?.(clamped)
  }

  const handleDecrement = () => updateValue(value - 1)
  const handleIncrement = () => updateValue(value + 1)

  const handleInputChange: React.ChangeEventHandler<
    HTMLInputElement
  > = event => {
    const parsed = Number.parseInt(event.target.value, 10)
    if (Number.isNaN(parsed)) setText(event.target.value)
    else updateValue(parsed)
  }

  return (
    <div
      className=' w-fit flex items-center border border-border-light rounded-md overflow-hidden bg-paper
        focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10'
    >
      <button
        type='button'
        aria-label={decrementLabel}
        disabled={value <= min}
        onClick={handleDecrement}
        className='size-8 flex items-center justify-center bg-tertiary border-none
          cursor-pointer text-text-secondary text-base font-medium transition-all
          duration-200 select-none hover:bg-paper hover:text-text-primary
          active:bg-text-secondary active:scale-95
          disabled:opacity-40 disabled:cursor-not-allowed disabled:bg-tertiary
          disabled:text-text-secondary disabled:hover:bg-tertiary disabled:hover:text-text-secondary'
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
        onBlur={() => setText(String(value))}
        className='
          w-8 h-8 border-none text-center text-sm text-text-primary bg-paper
          outline-none font-medium
          [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0
          [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-inner-spin-button]:m-0
          [&[type=number]]:[-moz-appearance:textfield]
        '
        onChange={handleInputChange}
      />
      <button
        type='button'
        aria-label={incrementLabel}
        disabled={value >= max}
        onClick={handleIncrement}
        className='size-8 flex items-center justify-center bg-tertiary border-none
          cursor-pointer text-text-secondary text-base font-medium transition-all
          duration-200 select-none hover:bg-paper hover:text-text-primary
          active:bg-text-secondary active:scale-95
          disabled:opacity-40 disabled:cursor-not-allowed disabled:bg-tertiary
          disabled:text-text-secondary disabled:hover:bg-tertiary disabled:hover:text-text-secondary'
      >
        +
      </button>
    </div>
  )
}
