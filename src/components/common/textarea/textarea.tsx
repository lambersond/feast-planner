import { forwardRef } from 'react'
import clsx from 'clsx'
import type { TextAreaProps } from './types'

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
  function TextArea(
    {
      label,
      error,
      register,
      className = '',
      name = 'textarea',
      registerOptions,
      hideError = false,
      ...props
    },
    ref,
  ) {
    const classes = clsx(
      'mt-1 block w-full appearance-none rounded-md bg-transparent border border-border-light focus:border-primary px-3 py-2 outline-none placeholder:text-text-secondary',
      className,
    )

    return (
      <div className='flex flex-col gap-1 mb-2'>
        {!!label && (
          <label
            className='text-sm text-text-secondary font-bold uppercase'
            htmlFor={name}
          >
            {label}
            {props.required && <sup>*</sup>}
          </label>
        )}
        <textarea
          id={name}
          name={name}
          className={classes}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${name}-error` : undefined}
          ref={ref}
          {...register?.(name, registerOptions)}
          {...props}
        />
        {!hideError && error && (
          <p
            id={`${name}-error`}
            className='text-danger text-xs italic h-4 mb-2'
          >
            {error}
          </p>
        )}
      </div>
    )
  },
)
