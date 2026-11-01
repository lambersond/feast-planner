'use client'

import clsx from 'clsx'
import { ChevronDown, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { SIZE_VARIANTS } from './constants'
import { DropdownItem } from './dropdown-item'
import { useDropdownMenu } from './use-dropdown-menu'
import { useDropdownSelection } from './use-dropdown-selection'
import type { DropdownOption, DropdownProps } from './types'

export function Dropdown<S, T>({
  options,
  onSelect,
  width = 'w-72',
  label,
  name = 'dropdown',
  selected,
  defaultEmpty = false,
  placeholder = 'No options available',
  searchable = false,
  searchPlaceholder = 'Search...',
  size = 'md',
  multiselection = false,
  clearable = false,
  clearAfterSelect = false,
  defaultSelectedId,
  ...props
}: Readonly<DropdownProps<S, T>>) {
  const menu = useDropdownMenu(options, searchable)
  const selection = useDropdownSelection({
    options,
    onSelect,
    selected,
    defaultSelectedId,
    defaultEmpty,
    placeholder,
    multiselection,
    clearAfterSelect,
  })

  // Get size variant classes
  const sizeClasses = SIZE_VARIANTS[size]

  const handleSelect = (option: DropdownOption<S, T>) => {
    if (multiselection) {
      selection.toggle(option)
      return
    }

    selection.choose(option)
    menu.close()
  }

  const dropdownList = menu.open && (
    <div
      ref={menu.listRef}
      className='fixed bg-paper shadow-2xl rounded-lg overflow-hidden z-[9999] max-h-66 mt-1'
      style={{
        top: `${menu.position.top}px`,
        left: `${menu.position.left}px`,
        width: `${menu.position.width}px`,
      }}
    >
      {searchable && (
        <div className='p-2 border-b border-border-light'>
          <input
            ref={menu.searchInputRef}
            type='text'
            value={menu.searchTerm}
            onChange={menu.onSearchChange}
            onKeyDown={menu.onSearchKeyDown}
            placeholder={searchPlaceholder}
            className={clsx(
              'w-full bg-paper border border-border-light rounded focus:outline-none focus:ring-1 focus:ring-primary text-text-primary placeholder-text-secondary',
              sizeClasses.searchInput,
            )}
          />
        </div>
      )}
      <div className='cursor-pointer max-h-52 overflow-y-auto'>
        {menu.filteredOptions.length > 0 ? (
          menu.filteredOptions.map(option => (
            <DropdownItem
              key={String(option.id)}
              option={option}
              size={size}
              multiselection={multiselection}
              selected={selection.isSelected(option.id)}
              onSelect={handleSelect}
            />
          ))
        ) : (
          <div
            className={clsx('text-text-secondary italic', sizeClasses.option)}
          >
            No options found
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className='relative inline-flex flex-col text-left rounded-md w-full'>
      {!!label && (
        <label
          className={clsx(
            'text-text-secondary font-semibold',
            sizeClasses.label,
          )}
          htmlFor={name}
        >
          {label}
          {props.required && <sup>*</sup>}
        </label>
      )}
      <div className='relative'>
        <button
          ref={menu.buttonRef}
          name={name}
          type='button'
          data-testid='Dropdown__button'
          onClick={menu.toggle}
          className={clsx(
            'inline-flex items-center justify-between rounded-md border border-border-light bg-paper/60 text-text-primary focus:outline-none cursor-pointer hover:bg-paper/75 w-full',
            width,
            sizeClasses.button,
          )}
        >
          <span className='flex-1 truncate text-left'>
            {selection.buttonText}
          </span>
          <ChevronDown
            className={clsx('text-text-secondary ml-auto', sizeClasses.icon)}
          />
        </button>

        {clearable && selection.hasSelection && (
          <button
            type='button'
            onClick={selection.onClear}
            className={clsx(
              'absolute top-1/2 -translate-y-1/2 hover:bg-tertiary/50 rounded p-0.5 transition-colors z-10',
              sizeClasses.clearButton,
            )}
            aria-label='Clear selection'
          >
            <X className={clsx('text-text-secondary', sizeClasses.icon)} />
          </button>
        )}
      </div>
      {globalThis.window !== undefined &&
        createPortal(dropdownList, document.body)}
    </div>
  )
}
