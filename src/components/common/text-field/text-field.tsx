import { type ReactNode, useId } from 'react'
import { cx } from '@/utils/cx'
import type { FieldProps, TextAreaProps, TextFieldProps } from './types'

const CONTROL =
  'w-full rounded-lg border bg-slate-950/40 px-3 text-sm text-slate-100 transition-colors placeholder:text-slate-500 focus:ring-2 focus:outline-none disabled:opacity-60 read-only:text-slate-300'

function controlClasses(error?: string) {
  return cx(
    CONTROL,
    error
      ? 'border-red-400 focus:border-red-400 focus:ring-red-400/30'
      : 'border-slate-600 hover:border-slate-500 focus:border-sky-400 focus:ring-sky-400/30',
  )
}

function messageId(id: string, { error, hint }: FieldProps) {
  return error || hint ? `${id}-message` : undefined
}

/** A label, the control, and its hint or error. */
function Field({
  id,
  label,
  hideLabel,
  required,
  hint,
  error,
  className,
  children,
}: Readonly<FieldProps & { id: string; children: ReactNode }>) {
  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      <label
        htmlFor={id}
        className={cx(
          'text-sm font-medium text-slate-200',
          hideLabel && 'sr-only',
        )}
      >
        {label}
        {required && (
          <span className='text-red-300' aria-hidden>
            {' '}
            *
          </span>
        )}
      </label>
      {children}
      {(error || hint) && (
        <p
          id={`${id}-message`}
          className={cx('text-xs', error ? 'text-red-300' : 'text-slate-400')}
        >
          {error || hint}
        </p>
      )}
    </div>
  )
}

export function TextField({
  label,
  hideLabel,
  required,
  hint,
  error,
  className,
  icon: Icon,
  compact = false,
  id,
  ...props
}: Readonly<TextFieldProps>) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const field = { label, hideLabel, required, hint, error, className }

  return (
    <Field id={inputId} {...field}>
      <div className='relative'>
        {Icon && (
          <Icon className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400' />
        )}
        <input
          {...props}
          id={inputId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId(inputId, field)}
          className={cx(
            controlClasses(error),
            compact ? 'h-9' : 'h-10',
            Icon && 'pl-9',
          )}
        />
      </div>
    </Field>
  )
}

export function TextArea({
  label,
  hideLabel,
  required,
  hint,
  error,
  className,
  compact = false,
  id,
  rows = 3,
  ...props
}: Readonly<TextAreaProps>) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const field = { label, hideLabel, required, hint, error, className }

  return (
    <Field id={inputId} {...field}>
      <textarea
        {...props}
        id={inputId}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={messageId(inputId, field)}
        className={cx(
          controlClasses(error),
          'max-h-96 field-sizing-content resize-y',
          compact ? 'min-h-16 py-1.5' : 'min-h-20 py-2',
        )}
      />
    </Field>
  )
}
