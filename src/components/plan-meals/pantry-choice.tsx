import { useId } from 'react'
import { PANTRY_LABELS } from './constants'
import { PANTRY_FILTERS } from '@/constants'
import type { PantryChoiceProps } from './types'

// Each choice a row a finger can hit, its radio in line with the legend
const OPTION =
  '-mx-2 flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-text-primary transition-colors hover:bg-hover'
const RADIO = 'size-5 shrink-0 cursor-pointer accent-primary'

/**
 * Whether the pantry narrows the recipes picked from, and how far, loosest
 * to strictest: any recipe, those using something at home, those missing
 * a few things at most, or those with everything at home.
 */
export function PantryChoice({ value, onChange }: Readonly<PantryChoiceProps>) {
  const name = useId()

  return (
    <fieldset className='flex flex-col'>
      <legend className='mb-1 text-sm font-semibold text-text-primary'>
        Pantry
      </legend>
      {PANTRY_FILTERS.map(filter => (
        <label key={filter} className={OPTION}>
          <input
            type='radio'
            name={name}
            value={filter}
            checked={value === filter}
            onChange={() => onChange(filter)}
            className={RADIO}
          />
          {PANTRY_LABELS[filter]}
        </label>
      ))}
    </fieldset>
  )
}
