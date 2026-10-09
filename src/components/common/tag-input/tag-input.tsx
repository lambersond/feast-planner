import {
  type ClipboardEvent,
  type KeyboardEvent,
  useId,
  useRef,
  useState,
} from 'react'
import { X } from 'lucide-react'
import { cx } from '@/utils/cx'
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
    <div className='flex flex-col gap-1.5'>
      <label htmlFor={id} className='text-sm font-medium text-slate-200'>
        {label}
      </label>
      <div className='relative'>
        <div
          onClick={() => ownInputRef.current?.focus()}
          className={cx(
            'flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border bg-slate-950/40 px-2 py-1.5 transition-colors focus-within:ring-2',
            error
              ? 'border-red-400 focus-within:ring-red-400/30'
              : 'border-slate-600 focus-within:border-sky-400 focus-within:ring-sky-400/30 hover:border-slate-500',
          )}
        >
          {value.length > 0 && (
            <ul aria-label={label} className='flex flex-wrap gap-1.5'>
              {value.map(tag => (
                <li
                  key={tag}
                  className='inline-flex items-center gap-0.5 rounded-full bg-slate-700 py-0.5 pr-0.5 pl-2.5 text-xs font-medium text-slate-100'
                >
                  {tag}
                  <button
                    type='button'
                    aria-label={`Remove ${tag}`}
                    onClick={() => remove(tag)}
                    className='rounded-full p-1 text-slate-300 hover:bg-slate-600 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400'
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
            className='h-7 min-w-28 flex-1 bg-transparent px-1 text-sm text-slate-100 outline-none placeholder:text-slate-500'
          />
        </div>
        {showOptions && (
          <ul
            id={`${id}-options`}
            role='listbox'
            aria-label={`Suggested ${label.toLowerCase()}`}
            className='absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-700 bg-slate-800 p-1 shadow-xl'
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
                className={cx(
                  'cursor-pointer rounded-md px-2.5 py-1.5 text-sm text-slate-200',
                  index === active ? 'bg-slate-700' : 'hover:bg-slate-700/60',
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
          className={cx('text-xs', error ? 'text-red-300' : 'text-slate-400')}
        >
          {message}
        </p>
      )}
    </div>
  )
}
