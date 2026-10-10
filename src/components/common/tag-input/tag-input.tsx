import {
  type ClipboardEvent,
  type KeyboardEvent,
  useId,
  useRef,
  useState,
} from 'react'
import clsx from 'clsx'
import { X } from 'lucide-react'
import type { TagInputProps } from './types'

const MAX_SUGGESTIONS = 8
const SEPARATORS = /[\n,]/

function normalize(tag: string) {
  return tag.trim().toLowerCase()
}

/**
 * Free-form tags shown as chips. Enter or a comma adds what was typed, and
 * matching tags from `suggestions` can be picked from a list.
 */
export function TagInput({
  label,
  value,
  onChange,
  onBlur,
  suggestions = [],
  hint,
  error,
  placeholder = 'Add a tag',
  inputRef,
}: Readonly<TagInputProps>) {
  const id = useId()
  const ownInputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const query = normalize(text)
  const options = suggestions
    .filter(tag => !value.includes(tag) && tag.includes(query))
    .slice(0, MAX_SUGGESTIONS)
  const showOptions = open && options.length > 0
  const activeOption = showOptions ? options[active] : undefined
  const message = error || hint

  const add = (...tags: string[]) => {
    const next = [...value]
    for (const tag of tags.map(item => normalize(item))) {
      if (tag && !next.includes(tag)) next.push(tag)
    }
    if (next.length !== value.length) onChange(next)
    setText('')
    setActive(-1)
  }

  const remove = (tag: string) => {
    onChange(value.filter(item => item !== tag))
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'Enter':
      case ',': {
        // Enter would otherwise submit the form the field is in
        event.preventDefault()
        if (activeOption) add(activeOption)
        else if (query) add(text)
        break
      }
      case 'Backspace': {
        const last = value.at(-1)
        if (!text && last) remove(last)
        break
      }
      case 'ArrowDown': {
        event.preventDefault()
        setOpen(true)
        setActive(index => (index + 1 < options.length ? index + 1 : 0))
        break
      }
      case 'ArrowUp': {
        event.preventDefault()
        setOpen(true)
        setActive(index => (index > 0 ? index - 1 : options.length - 1))
        break
      }
      case 'Escape': {
        if (showOptions) {
          // Close the list, not the modal around it
          event.preventDefault()
          setOpen(false)
          setActive(-1)
        }
        break
      }
    }
  }

  // Pasting "dinner, soup, quick" adds three tags
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text')
    if (!SEPARATORS.test(pasted)) return
    event.preventDefault()
    add(text, ...pasted.split(SEPARATORS))
  }

  const setInput = (element: HTMLInputElement | null) => {
    ownInputRef.current = element
    if (typeof inputRef === 'function') inputRef(element)
    else if (inputRef) inputRef.current = element
  }

  return (
    // Laid out like the common Input, so it sits in forms beside them
    <div className='flex w-full flex-col'>
      <label
        htmlFor={id}
        className='text-[10px] font-semibold tracking-widest text-text-secondary uppercase'
      >
        {label}
      </label>
      <div className='relative mt-1'>
        <div
          onClick={() => ownInputRef.current?.focus()}
          className={clsx(
            'flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border bg-paper px-2 py-1.5 transition-colors',
            error
              ? 'border-danger'
              : 'border-border-light focus-within:border-primary',
          )}
        >
          {value.length > 0 && (
            <ul aria-label={label} className='flex flex-wrap gap-1.5'>
              {value.map(tag => (
                <li
                  key={tag}
                  className='inline-flex items-center gap-0.5 rounded-full bg-tertiary py-0.5 pr-0.5 pl-2.5 text-xs font-medium text-text-primary'
                >
                  {tag}
                  <button
                    type='button'
                    aria-label={`Remove ${tag}`}
                    onClick={() => remove(tag)}
                    className='cursor-pointer rounded-full p-1 text-text-secondary hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
                  >
                    <X className='size-3' />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <input
            ref={setInput}
            id={id}
            role='combobox'
            aria-autocomplete='list'
            aria-expanded={showOptions}
            aria-controls={`${id}-options`}
            aria-activedescendant={
              activeOption ? `${id}-option-${active}` : undefined
            }
            aria-invalid={error ? true : undefined}
            aria-describedby={message ? `${id}-message` : undefined}
            autoComplete='off'
            enterKeyHint='enter'
            value={text}
            placeholder={value.length === 0 ? placeholder : ''}
            onChange={event => {
              setText(event.target.value)
              setOpen(true)
              setActive(-1)
            }}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              if (query) add(text)
              setOpen(false)
              onBlur?.()
            }}
            className='h-7 min-w-28 flex-1 bg-transparent px-1 text-text-primary outline-none placeholder:text-text-secondary'
          />
        </div>
        {showOptions && (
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
                onClick={() => add(tag)}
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
