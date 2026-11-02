'use client'

import { useId } from 'react'
import type { MethodChoiceProps } from './types'

/**
 * Which way to cook it, as a row of options that wraps where the names
 * don't fit on one line, as on phones.
 */
export function MethodChoice({
  names,
  chosen,
  onChoose,
}: Readonly<MethodChoiceProps>) {
  const group = useId()

  return (
    <fieldset>
      <legend className='mb-2 text-sm font-semibold text-text-secondary'>
        Method
      </legend>
      <div className='flex w-full flex-wrap gap-1 rounded-2xl bg-card p-1 md:w-fit md:max-w-full'>
        {names.map(name => (
          <label key={name} className='flex-auto cursor-pointer'>
            <input
              type='radio'
              name={group}
              value={name}
              checked={chosen === name}
              onChange={() => onChoose(name)}
              className='peer sr-only'
            />
            <span className='flex min-h-11 items-center justify-center rounded-xl px-4 py-2 text-center font-semibold text-text-secondary transition-colors peer-checked:bg-text-primary peer-checked:font-bold peer-checked:text-page peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary hover:text-text-primary peer-checked:hover:text-page'>
              {name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
