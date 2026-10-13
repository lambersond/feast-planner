import { forwardRef } from 'react'
import clsx from 'clsx'
import { ChevronDown } from 'lucide-react'
import type { SelectProps } from './types'

const SIZES = {
  sm: 'h-8 pl-2.5 pr-8 text-sm',
  md: 'h-10 pl-3 pr-9',
  // 44 px, as tall as a medium button, with room for "Tomorrow, Oct 15"
  // beside the meal on a phone
  lg: 'h-11 pl-3 pr-7 text-[0.9375rem] font-semibold',
}

/**
 * A native select, styled like the common Input. Phones show their own
 * picker for it.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    {
      label,
      name = 'select',
      size = 'md',
      className,
      containerClassName,
      children,
      ...props
    },
    ref,
  ) {
    return (
      <div className={clsx('flex flex-col', containerClassName)}>
        {!!label && (
          <label
            className='text-sm font-semibold text-text-secondary'
            htmlFor={name}
          >
            {label}
          </label>
        )}
        <div className={clsx('relative', { 'mt-1': !!label })}>
          <select
            ref={ref}
            id={name}
            name={name}
            className={clsx(
              'block w-full appearance-none rounded-md border border-border-light bg-paper text-text-primary outline-none focus:border-primary disabled:cursor-not-allowed disabled:text-platinum',
              SIZES[size],
              className,
            )}
            {...props}
          >
            {children}
          </select>
          <ChevronDown
            aria-hidden
            className='pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-text-secondary'
          />
        </div>
      </div>
    )
  },
)
