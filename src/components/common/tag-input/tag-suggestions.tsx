import clsx from 'clsx'
import type { TagSuggestionsProps } from './types'

export function TagSuggestions({
  id,
  label,
  options,
  active,
  onPick,
}: Readonly<TagSuggestionsProps>) {
  return (
    <ul
      id={`${id}-options`}
      role='listbox'
      aria-label={`Suggested ${label.toLowerCase()}`}
      className='absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-border-light bg-paper shadow-2xl'
    >
      {options.map((tag, index) => (
        <li
          key={tag}
          id={`${id}-option-${index}`}
          role='option'
          aria-selected={index === active}
          // Keeps focus in the input, so picking doesn't blur it
          onMouseDown={event => event.preventDefault()}
          onClick={() => onPick(tag)}
          className={clsx(
            'cursor-pointer px-4 py-2',
            index === active
              ? 'bg-tertiary text-text-primary'
              : 'text-text-secondary hover:bg-tertiary/50 hover:text-text-primary',
          )}
        >
          {tag}
        </li>
      ))}
    </ul>
  )
}
