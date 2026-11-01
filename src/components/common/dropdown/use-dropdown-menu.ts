import { useEffect, useRef, useState } from 'react'
import { filterOptions } from './utils'
import type { DropdownOption, DropdownPosition } from './types'

/** Whether the list is open, where it sits, and what the search leaves in it. */
export function useDropdownMenu<S, T>(
  options: DropdownOption<S, T>[],
  searchable: boolean,
) {
  const [open, setOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [position, setPosition] = useState<DropdownPosition>({
    top: 0,
    left: 0,
    width: 0,
  })
  const listRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // Filter options based on search term
  const filteredOptions = searchable
    ? filterOptions(options, searchTerm)
    : options

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        listRef.current &&
        !listRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
        setSearchTerm('')
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (!open || !buttonRef.current) return

    const rect = buttonRef.current.getBoundingClientRect()
    setPosition({
      top: rect.bottom + window.scrollY,
      left: rect.left + window.scrollX,
      width: rect.width,
    })

    if (searchable) {
      setTimeout(() => {
        searchInputRef.current?.focus()
      }, 0)
    }
  }, [open, searchable])

  const close = () => {
    setOpen(false)
    setSearchTerm('')
  }

  const toggle = () => {
    setOpen(!open)
    if (!open) {
      setSearchTerm('')
    }
  }

  const onSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value)
  }

  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      close()
    } else if (e.key === 'ArrowDown' && filteredOptions.length > 0) {
      e.preventDefault()
    }
  }

  return {
    open,
    searchTerm,
    position,
    listRef,
    buttonRef,
    searchInputRef,
    filteredOptions,
    close,
    toggle,
    onSearchChange,
    onSearchKeyDown,
  }
}
