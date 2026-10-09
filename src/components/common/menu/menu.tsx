'use client'

import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { cx } from '@/utils/cx'
import type { MenuProps } from './types'

function menuItems(menu: HTMLElement | null) {
  return [...(menu?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
}

/** A button that opens a list of actions, following the ARIA menu pattern. */
export function Menu({
  label,
  trigger,
  items,
  header,
  triggerClassName,
}: Readonly<MenuProps>) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return

    menuItems(menuRef.current)[0]?.focus()

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const close = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const options = menuItems(menuRef.current)
    const current = options.indexOf(document.activeElement as HTMLElement)
    const focusAt = (index: number) => {
      event.preventDefault()
      options[(index + options.length) % options.length]?.focus()
    }

    switch (event.key) {
      case 'ArrowDown': {
        focusAt(current + 1)
        break
      }
      case 'ArrowUp': {
        focusAt(current - 1)
        break
      }
      case 'Home': {
        focusAt(0)
        break
      }
      case 'End': {
        focusAt(options.length - 1)
        break
      }
      case 'Escape': {
        event.preventDefault()
        close()
        break
      }
      case 'Tab': {
        setOpen(false)
        break
      }
    }
  }

  return (
    <div ref={rootRef} className='relative'>
      <button
        ref={triggerRef}
        id={`${id}-trigger`}
        type='button'
        aria-label={label}
        aria-haspopup='menu'
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        onClick={() => setOpen(value => !value)}
        className={cx(
          'flex rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400',
          triggerClassName,
        )}
      >
        {trigger}
      </button>
      {open && (
        <div
          ref={menuRef}
          id={`${id}-menu`}
          role='menu'
          aria-labelledby={`${id}-trigger`}
          onKeyDown={onKeyDown}
          className='absolute top-full right-0 z-50 mt-2 w-56 rounded-xl border border-slate-700 bg-slate-800 p-1 shadow-xl'
        >
          {header && (
            <div className='border-b border-slate-700 px-3 pt-2 pb-3'>
              {header}
            </div>
          )}
          {items.map(({ key, label: itemLabel, icon: Icon, onSelect }) => (
            <button
              key={key}
              type='button'
              role='menuitem'
              tabIndex={-1}
              onClick={() => {
                close()
                onSelect()
              }}
              className='flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-700 focus:bg-slate-700 focus:outline-none'
            >
              {Icon && <Icon className='size-4 text-slate-400' />}
              {itemLabel}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
