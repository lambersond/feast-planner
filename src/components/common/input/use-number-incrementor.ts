import { useState } from 'react'
import type { NumberIncrementorStateOptions } from './types'

/**
 * A number that steps, or is typed, within `min` and `max`. `value` controls
 * it; without one it keeps its own.
 */
export function useNumberIncrementor({
  defaultValue,
  value: controlledValue,
  onChange,
  min,
  max,
}: NumberIncrementorStateOptions) {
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

  const decrement = () => updateValue(value - 1)
  const increment = () => updateValue(value + 1)

  const onTextChange: React.ChangeEventHandler<HTMLInputElement> = event => {
    const parsed = Number.parseInt(event.target.value, 10)
    if (Number.isNaN(parsed)) setText(event.target.value)
    else updateValue(parsed)
  }

  const showValue = () => setText(String(value))

  return { value, text, decrement, increment, onTextChange, showValue }
}
