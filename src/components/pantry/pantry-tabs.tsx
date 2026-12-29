import clsx from 'clsx'
import { PANTRY_TABS } from './constants'
import {
  panelId,
  SegmentedTabs,
  tabId,
} from '@/components/common/segmented-tabs'
import type { PantryTab, PantryTabsProps } from './types'
import type { ReactNode } from 'react'

const LABELS: Record<PantryTab, string> = {
  pantry: 'Pantry',
  make: 'What you can make',
}

/**
 * The pantry and What you can make: on a phone, two tabs, the one chosen
 * shown; on a screen wide enough, two columns, What you can make beside the
 * pantry, as if the tabs weren't there. What shows is up to the styles, as
 * on the recipe page, and the tab roles go when it's wide.
 */
export function PantryTabs({
  tabs: { id, wide, chosen, choose },
  pantry,
  make,
}: Readonly<PantryTabsProps>) {
  const panels: Record<PantryTab, ReactNode> = { pantry, make }

  return (
    <>
      <div className='lg:hidden'>
        <SegmentedTabs
          label='Show'
          id={id}
          tabs={PANTRY_TABS}
          labels={LABELS}
          chosen={chosen}
          onChoose={choose}
        />
      </div>
      {/* Beside the pantry, What you can make keeps up to 440 px. It
          scrolls with the page, so there's no scroll inside a scroll */}
      <div className='flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,27.5rem)] lg:items-start lg:gap-10'>
        {PANTRY_TABS.map(tab => (
          <div
            key={tab}
            id={panelId(id, tab)}
            role={wide ? undefined : 'tabpanel'}
            aria-labelledby={wide ? undefined : tabId(id, tab)}
            className={clsx(
              'flex min-w-0 flex-col gap-6',
              tab !== chosen && 'max-lg:hidden',
            )}
          >
            {panels[tab]}
          </div>
        ))}
      </div>
    </>
  )
}
