import { useId } from 'react'
import clsx from 'clsx'
import { TagList } from './tag-list'
import { TagSuggestions } from './tag-suggestions'
import { useTagInput } from './use-tag-input'
import type { TagInputProps } from './types'

/**
 * Free-form tags shown as chips. Enter or a comma adds what was typed, and
 * matching tags from `suggestions` can be picked from a list.
 */
export function TagInput({
  label,
  value,
  onChange,
  onBlur,
  suggestions,
  hint,
  error,
  placeholder = 'Add a tag',
  inputRef,
}: Readonly<TagInputProps>) {
  const id = useId()
  const tagInput = useTagInput({
    value,
    onChange,
    onBlur,
    suggestions,
    inputRef,
  })
  const message = error || hint
  const activeId = tagInput.activeOption
    ? `${id}-option-${tagInput.active}`
    : undefined

  return (
    // Laid out like the common Input, so it sits in forms beside them
    <div className='flex w-full flex-col'>
      <label htmlFor={id} className='text-sm font-semibold text-text-secondary'>
        {label}
      </label>
      <div className='relative mt-1'>
        <div
          onClick={tagInput.focusInput}
          className={clsx(
            'flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border bg-paper px-2 py-1.5 transition-colors',
            error
              ? 'border-danger'
              : 'border-border-light focus-within:border-primary',
          )}
        >
          {value.length > 0 && (
            <TagList label={label} tags={value} onRemove={tagInput.remove} />
          )}
          <input
            ref={tagInput.setInput}
            id={id}
            role='combobox'
            aria-autocomplete='list'
            aria-expanded={tagInput.showOptions}
            aria-controls={`${id}-options`}
            aria-activedescendant={activeId}
            aria-invalid={error ? true : undefined}
            aria-describedby={message ? `${id}-message` : undefined}
            autoComplete='off'
            enterKeyHint='enter'
            value={tagInput.text}
            placeholder={value.length === 0 ? placeholder : ''}
            {...tagInput.inputHandlers}
            className='h-7 min-w-28 flex-1 bg-transparent px-1 text-text-primary outline-none placeholder:text-text-secondary'
          />
        </div>
        {tagInput.showOptions && (
          <TagSuggestions
            id={id}
            label={label}
            options={tagInput.options}
            active={tagInput.active}
            onPick={tagInput.add}
          />
        )}
      </div>
      {message && (
        <p
          id={`${id}-message`}
          className={clsx(
            'mt-1 mb-2 text-xs italic',
            error ? 'text-danger' : 'text-text-secondary',
          )}
        >
          {message}
        </p>
      )}
    </div>
  )
}
