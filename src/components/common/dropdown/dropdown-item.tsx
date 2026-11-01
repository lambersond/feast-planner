import clsx from 'clsx'
import { Check } from 'lucide-react'
import { SIZE_VARIANTS } from './constants'
import type { DropdownItemProps } from './types'

export function DropdownItem<S, T>({
  option,
  size,
  multiselection,
  selected,
  onSelect,
}: Readonly<DropdownItemProps<S, T>>) {
  const sizeClasses = SIZE_VARIANTS[size]

  return (
    <button
      data-testid={`Dropdown__option-${option.id}`}
      onClick={() => onSelect(option)}
      className={clsx(
        'w-full text-left text-text-secondary hover:text-text-primary hover:bg-tertiary/50 cursor-pointer flex items-center gap-2',
        sizeClasses.option,
        multiselection && selected && 'bg-tertiary/30',
      )}
    >
      {multiselection && (
        <div
          className={clsx(
            'flex-shrink-0 rounded border-2 flex items-center justify-center transition-colors',
            sizeClasses.checkbox,
            selected
              ? 'bg-primary border-primary text-on-primary'
              : 'border-border bg-page',
          )}
        >
          {selected && (
            <Check className='w-full h-full p-0.5' strokeWidth={3} />
          )}
        </div>
      )}
      <span className='flex-1'>{option.label}</span>
    </button>
  )
}
