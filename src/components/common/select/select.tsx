import { forwardRef } from 'react'
import clsx from 'clsx'
import { ChevronDown } from 'lucide-react'
import type { SelectProps } from './types'

const SIZES = {
  sm: 'h-8 pl-2.5 pr-8 text-sm',
  md: 'h-10 pl-3 pr-9',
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
            className='text-[10px] font-semibold tracking-widest text-text-secondary uppercase'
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
