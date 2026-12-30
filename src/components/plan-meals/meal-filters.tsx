import { type KeyboardEvent, useId, useState } from 'react'
import { TAGS_SHOWN } from './constants'
import { PantrySlider } from './pantry-slider'
import { TagChips } from './tag-chips'
import { findTags, toggleTag } from './utils/tags'
import { Input, NumberIncrementor, Switch } from '@/components/common'
import { MAX_MEALS } from '@/constants'
import type { MealFiltersProps } from './types'

/**
 * How many meals to pick, how much the pantry counts, which tags they
 * should have, and which tags they shouldn't. A tag can be in one list or
 * the other, not both.
 */
export function MealFilters({
  plan,
  pantryEmpty,
  tags,
  exclude,
  allTags,
  schedule,
  onChange,
}: Readonly<MealFiltersProps>) {
  const id = useId()
  const [query, setQuery] = useState('')
  const words = query.trim().toLowerCase()
  const found = words ? findTags(allTags, words) : undefined

  const toggleInclude = (tag: string) => {
    onChange(toggleTag({ tags, exclude }, 'tags', tag))
  }

  const toggleExclude = (tag: string) => {
    onChange(toggleTag({ tags, exclude }, 'exclude', tag))
  }

  const clearOnEscape = (event: KeyboardEvent<HTMLInputElement>) => {
    // Escape clears the search, so it's quick to start over
    if (event.key === 'Escape' && query) {
      event.preventDefault()
      setQuery('')
    }
  }

  const optional = (
    <span className='font-normal text-text-secondary'>(optional)</span>
  )

  return (
    <div className='flex flex-col gap-5'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <label
          htmlFor={`${id}-count`}
          className='text-sm font-semibold text-text-primary'
        >
          How many meals?
        </label>
        <NumberIncrementor
          id={`${id}-count`}
          value={plan.count}
          min={1}
          max={MAX_MEALS}
          decrementLabel='Fewer meals'
          incrementLabel='More meals'
          onChange={count => onChange({ count })}
        />
      </div>

      {schedule}

      <hr className='border-border-light' />
      <PantrySlider
        value={plan.pantry}
        empty={pantryEmpty}
        onChange={pantry => onChange({ pantry })}
      />

      {allTags.length > 0 && (
        <>
          <hr className='border-border-light' />
          {/* Only needed once some tags are tucked away */}
          {allTags.length > TAGS_SHOWN && (
            <div className='flex flex-col gap-1'>
              <label
                htmlFor={`${id}-tag-search`}
                className='text-sm font-semibold text-text-primary'
              >
                Find a tag
              </label>
              <Input
                name={`${id}-tag-search`}
                type='search'
                placeholder='Such as chicken'
                value={query}
                onChange={event => setQuery(event.target.value)}
                onKeyDown={clearOnEscape}
                hideError
              />
              {found?.length === 0 && (
                <p className='text-sm text-text-secondary' role='status'>
                  {`No tags match “${query.trim()}”.`}
                </p>
              )}
            </div>
          )}
          <TagChips
            legend={<>Only recipes tagged {optional}</>}
            allTags={allTags}
            found={found}
            chosen={tags}
            tone='include'
            onToggle={toggleInclude}
          >
            {tags.length > 1 && (
              <Switch
                name={`${id}-match-all`}
                role='switch'
                label='Only recipes with every chosen tag'
                labelSize='sm'
                size='lg'
                checked={plan.match === 'all'}
                onChange={event =>
                  onChange({ match: event.target.checked ? 'all' : 'any' })
                }
              />
            )}
          </TagChips>
          <TagChips
            legend={<>Skip recipes tagged {optional}</>}
            allTags={allTags}
            found={found}
            chosen={exclude}
            tone='exclude'
            onToggle={toggleExclude}
          />
        </>
      )}
    </div>
  )
}
