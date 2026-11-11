import {
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
  useRef,
  useState,
} from 'react'
import { matchingSuggestions, nextIndex, previousIndex } from './utils'
import { addTags, normalizeTag } from '@/utils/tags'
import type { TagInputStateOptions } from './types'

const SEPARATORS = /[\n,]/

/**
 * What's typed into a TagInput, the suggestions it matches, and the keys
 * that add, remove and pick tags.
 */
export function useTagInput({
  value,
  onChange,
  onBlur,
  suggestions = [],
  inputRef,
}: TagInputStateOptions) {
  const ownInputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const query = normalizeTag(text)
  const options = matchingSuggestions(suggestions, value, query)
  const showOptions = open && options.length > 0
  const activeOption = showOptions ? options[active] : undefined

  const add = (...tags: string[]) => {
    // As many as are typed: a form says when there are too many, rather
    // than leaving some off unsaid
    const next = addTags(value, tags, Infinity)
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
        setActive(index => nextIndex(index, options.length))
        break
      }
      case 'ArrowUp': {
        event.preventDefault()
        setOpen(true)
        setActive(index => previousIndex(index, options.length))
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

  const onTextChange = (event: ChangeEvent<HTMLInputElement>) => {
    setText(event.target.value)
    setOpen(true)
    setActive(-1)
  }

  const onInputBlur = () => {
    if (query) add(text)
    setOpen(false)
    onBlur?.()
  }

  const setInput = (element: HTMLInputElement | null) => {
    ownInputRef.current = element
    if (typeof inputRef === 'function') inputRef(element)
    else if (inputRef) inputRef.current = element
  }

  const focusInput = () => ownInputRef.current?.focus()

  return {
    text,
    options,
    showOptions,
    active,
    activeOption,
    add,
    remove,
    setInput,
    focusInput,
    inputHandlers: {
      onChange: onTextChange,
      onKeyDown,
      onPaste,
      onFocus: () => setOpen(true),
      onBlur: onInputBlur,
    },
  }
}
