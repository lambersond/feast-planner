import { useId, useState } from 'react'
import clsx from 'clsx'
import { Check } from 'lucide-react'
import { NumberIncrementor, Switch } from '@/components/common'
import { MAX_MEALS, type MealPlan } from '@/hooks/use-meal-plan'

type MealFiltersProps = {
  plan: MealPlan
  /** The chosen tags that still exist on a recipe. */
  tags: string[]
  /** Every tag in use, most used first. */
  allTags: string[]
  onChange: (changes: Partial<Omit<MealPlan, 'mealIds'>>) => void
}

// Imported recipes bring lots of tags; the most used come first
const TAGS_SHOWN = 12

/** How many meals to pick, and which tags they should have. */
export function MealFilters({
  plan,
  tags,
  allTags,
  onChange,
}: Readonly<MealFiltersProps>) {
  const id = useId()
  const [showAllTags, setShowAllTags] = useState(false)
  const shownTags = showAllTags
    ? allTags
    : allTags.filter((tag, index) => index < TAGS_SHOWN || tags.includes(tag))

  const toggleTag = (tag: string) => {
    onChange({
      tags: tags.includes(tag)
        ? tags.filter(item => item !== tag)
        : [...tags, tag],
    })
  }

  return (
    <div className='flex flex-col gap-5'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <label
          htmlFor={`${id}-count`}
          className='text-sm font-medium text-text-primary'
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

      {allTags.length > 0 && (
        <fieldset className='flex flex-col gap-3'>
          <legend className='text-sm font-medium text-text-primary'>
            Only recipes tagged{' '}
            <span className='font-normal text-text-secondary'>(optional)</span>
          </legend>
          <div className='flex flex-wrap gap-2'>
            {shownTags.map(tag => {
              const pressed = tags.includes(tag)
              return (
                <button
                  key={tag}
                  type='button'
                  aria-pressed={pressed}
                  onClick={() => toggleTag(tag)}
                  className={clsx(
                    'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                    pressed
                      ? 'border-primary bg-primary/15 text-text-primary'
                      : 'border-border-light text-text-secondary hover:bg-hover hover:text-text-primary',
                  )}
                >
                  {pressed && <Check className='size-3.5 text-primary' />}
                  {tag}
                </button>
              )
            })}
            {allTags.length > TAGS_SHOWN && (
              <button
                type='button'
                aria-expanded={showAllTags}
                onClick={() => setShowAllTags(shown => !shown)}
                className='rounded-full px-3 py-1 text-sm text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary'
              >
                {showAllTags ? 'Fewer tags' : `All ${allTags.length} tags`}
              </button>
            )}
          </div>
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
        </fieldset>
      )}
    </div>
  )
}
