import { useState } from 'react'
import clsx from 'clsx'
import { Ban, Check } from 'lucide-react'
import { TAGS_SHOWN } from './constants'
import { shownTags } from './utils/tags'
import type { TagChipsProps } from './types'

const PRESSED = {
  include: {
    Icon: Check,
    chip: 'border-primary bg-primary/15',
    icon: 'text-primary',
  },
  exclude: {
    Icon: Ban,
    chip: 'border-danger bg-danger/15',
    icon: 'text-danger',
  },
}

/**
 * A group of tags to turn on and off, A to Z, with the less used ones on
 * request, or the ones searched for. Chosen tags always stay in view.
 */
export function TagChips({
  legend,
  allTags,
  found,
  chosen,
  tone,
  onToggle,
  children,
}: Readonly<TagChipsProps>) {
  const [showAll, setShowAll] = useState(false)
  const shown = shownTags(allTags, chosen, { found, showAll })
  const { Icon, chip, icon } = PRESSED[tone]

  return (
    <fieldset className='flex flex-col gap-3'>
      <legend className='text-sm font-semibold text-text-primary'>
        {legend}
      </legend>
      <div className='flex flex-wrap gap-2'>
        {shown.map(tag => {
          const pressed = chosen.includes(tag)
          return (
            <button
              key={tag}
              type='button'
              aria-pressed={pressed}
              onClick={() => onToggle(tag)}
              className={clsx(
                'inline-flex min-h-9 items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                pressed
                  ? clsx(chip, 'text-text-primary')
                  : 'border-border-light text-text-secondary hover:bg-hover hover:text-text-primary',
              )}
            >
              {pressed && (
                <Icon aria-hidden className={clsx('size-3.5', icon)} />
              )}
              {tag}
            </button>
          )
        })}
        {!found && allTags.length > TAGS_SHOWN && (
          <button
            type='button'
            aria-expanded={showAll}
            onClick={() => setShowAll(all => !all)}
            className='min-h-9 rounded-full px-3 py-1 text-sm font-semibold text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary'
          >
            {showAll ? 'Fewer tags' : `All ${allTags.length} tags`}
          </button>
        )}
      </div>
      {children}
    </fieldset>
  )
}
