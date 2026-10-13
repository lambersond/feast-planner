import { type ReactNode, useId, useState } from 'react'
import clsx from 'clsx'
import { Ban, Check } from 'lucide-react'
import { Input, NumberIncrementor, Switch } from '@/components/common'
import { MAX_MEALS } from '@/constants'
import type { MealPlanSettings } from '@/hooks/use-meal-plan'

type MealFiltersProps = {
  plan: MealPlanSettings
  /** The chosen tags that still exist on a recipe. */
  tags: string[]
  /** The excluded tags that still exist on a recipe. */
  exclude: string[]
  /** Every tag in use, most used first. */
  allTags: string[]
  /** Which meals of which days to fill, shown after how many. */
  schedule?: ReactNode
  onChange: (changes: Partial<MealPlanSettings>) => void
}

// Imported recipes bring lots of tags; the most used come first
const TAGS_SHOWN = 12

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

type TagChipsProps = {
  legend: ReactNode
  allTags: string[]
  /** The tags found by a search, when there is one. */
  found?: string[]
  chosen: string[]
  tone: keyof typeof PRESSED
  onToggle: (tag: string) => void
  children?: ReactNode
}

/**
 * A group of tags to turn on and off, with the less used ones on request,
 * or the ones searched for. Chosen tags always stay in view.
 */
function TagChips({
  legend,
  allTags,
  found,
  chosen,
  tone,
  onToggle,
  children,
}: Readonly<TagChipsProps>) {
  const [showAll, setShowAll] = useState(false)
  let shown = allTags
  if (found) {
    shown = [...found, ...chosen.filter(tag => !found.includes(tag))]
  } else if (!showAll) {
    shown = allTags.filter(
      (tag, index) => index < TAGS_SHOWN || chosen.includes(tag),
    )
  }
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

const without = (tags: string[], tag: string) =>
  tags.filter(item => item !== tag)

// The tags with the words in them, the ones that start with them first
function findTags(tags: string[], words: string) {
  const matching = tags.filter(tag => tag.toLowerCase().includes(words))
  const starting = matching.filter(tag => tag.toLowerCase().startsWith(words))
  return [...starting, ...matching.filter(tag => !starting.includes(tag))]
}

/**
 * How many meals to pick, which tags they should have, and which tags they
 * shouldn't. A tag can be in one list or the other, not both.
 */
export function MealFilters({
  plan,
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

  const toggleTag = (tag: string) => {
    onChange(
      tags.includes(tag)
        ? { tags: without(tags, tag) }
        : { tags: [...tags, tag], exclude: without(exclude, tag) },
    )
  }

  const toggleExclude = (tag: string) => {
    onChange(
      exclude.includes(tag)
        ? { exclude: without(exclude, tag) }
        : { exclude: [...exclude, tag], tags: without(tags, tag) },
    )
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
                onKeyDown={event => {
                  // Escape clears the search, so it's quick to start over
                  if (event.key === 'Escape' && query) {
                    event.preventDefault()
                    setQuery('')
                  }
                }}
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
            onToggle={toggleTag}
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
