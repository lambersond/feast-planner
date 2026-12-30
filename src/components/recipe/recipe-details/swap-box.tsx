import { Input } from '@/components/common'
import { PANTRY_LIMITS } from '@/constants'
import type { SwapBoxProps } from './types'

/**
 * A Your swaps box: what's used in place of one thing a recipe needs,
 * labelled with its name, described by the panel's hint, and marked invalid
 * with what's wrong under it, when something is.
 */
export function SwapBox({
  id,
  label,
  hintId,
  value,
  problem,
  disabled,
  boxRef,
  onChange,
}: Readonly<SwapBoxProps>) {
  const describedBy = problem ? `${hintId} ${id}-error` : hintId

  return (
    <Input
      ref={boxRef}
      name={id}
      label={label}
      type='text'
      autoComplete='off'
      autoCapitalize='sentences'
      enterKeyHint='done'
      maxLength={PANTRY_LIMITS.length}
      value={value}
      onChange={event => onChange(event.target.value)}
      error={problem}
      hideError={!problem}
      aria-describedby={describedBy}
      disabled={disabled}
      className='h-11'
    />
  )
}
