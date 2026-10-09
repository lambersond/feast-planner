import { useId } from 'react'
import { cx } from '@/utils/cx'
import type { SwitchProps } from './types'

/** An on/off toggle with a label and an optional description. */
export function Switch({
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: Readonly<SwitchProps>) {
  const id = useId()

  return (
    <div className='flex items-start gap-3'>
      <button
        id={id}
        type='button'
        role='switch'
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-description` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          'mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed disabled:opacity-50',
          checked ? 'bg-sky-500' : 'bg-slate-600',
        )}
      >
        <span
          className={cx(
            'size-5 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-5.5' : 'translate-x-0.5',
          )}
        />
      </button>
      <div className='flex flex-col gap-0.5'>
        <label
          id={`${id}-label`}
          htmlFor={id}
          className={cx(
            'text-sm font-medium',
            disabled ? 'text-slate-400' : 'cursor-pointer text-slate-100',
          )}
        >
          {label}
        </label>
        {description && (
          <p id={`${id}-description`} className='text-xs text-slate-400'>
            {description}
          </p>
        )}
      </div>
    </div>
  )
}
