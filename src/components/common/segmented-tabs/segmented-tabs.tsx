import { type KeyboardEvent, useImperativeHandle, useRef } from 'react'
import clsx from 'clsx'
import { panelId, tabId } from './utils'
import { tabForKey } from '@/utils/tab-keys'
import type { SegmentedTabsProps } from './types'

/**
 * Tabs as the segments of one bar, the chosen one filled in. Only the chosen
 * tab is a stop for Tab; the arrow keys, Home and End choose another and
 * focus it, as tabs do. The caller shows the panels, with the ids `panelId`
 * gives, labelled by the tabs `tabId` names.
 */
export function SegmentedTabs<T extends string>({
  label,
  id,
  tabs,
  labels,
  chosen,
  onChoose,
  describedBy,
  ref,
}: Readonly<SegmentedTabsProps<T>>) {
  const buttons = useRef<Partial<Record<T, HTMLButtonElement | null>>>({})
  useImperativeHandle(
    ref,
    () => ({ focus: () => buttons.current[chosen]?.focus() }),
    [chosen],
  )

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = tabForKey(tabs, chosen, event.key)
    if (next === undefined) return
    event.preventDefault()
    onChoose(next)
    buttons.current[next]?.focus()
  }

  return (
    <div
      role='tablist'
      aria-label={label}
      className='grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-card p-1'
    >
      {tabs.map(tab => (
        <button
          key={tab}
          ref={button => {
            buttons.current[tab] = button
          }}
          id={tabId(id, tab)}
          type='button'
          role='tab'
          aria-selected={tab === chosen}
          aria-controls={panelId(id, tab)}
          aria-describedby={describedBy}
          tabIndex={tab === chosen ? 0 : -1}
          onClick={() => onChoose(tab)}
          onKeyDown={onKeyDown}
          className={clsx(
            'min-h-11 cursor-pointer rounded-xl font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            tab === chosen
              ? 'bg-text-primary text-page'
              : 'text-text-secondary hover:text-text-primary',
          )}
        >
          {labels[tab]}
        </button>
      ))}
    </div>
  )
}
