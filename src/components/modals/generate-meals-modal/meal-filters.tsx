import { useId, useState } from 'react'
import { Check, Minus, Plus } from 'lucide-react'
import { IconButton } from '@/components/common/button'
import { MAX_MEALS, type MealPlan } from '@/hooks/use-meal-plan'
import { cx } from '@/utils/cx'
import type { TagMatch } from '@/utils/pick-meals'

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

const MATCHES: { value: TagMatch; label: string }[] = [
  { value: 'any', label: 'Any of them' },
  { value: 'all', label: 'All of them' },
]

function clampCount(value: number) {
  return Math.min(Math.max(Math.round(value) || 1, 1), MAX_MEALS)
}

/** A number box that can be cleared while typing a new number. */
function CountInput({
  id,
  value,
  onChange,
}: Readonly<{ id: string; value: number; onChange: (count: number) => void }>) {
  const [text, setText] = useState(String(value))
  const [shown, setShown] = useState(value)

  // Follow changes from the buttons beside it
  if (value !== shown) {
    setShown(value)
    setText(String(value))
  }

  return (
    <input
      id={id}
      type='number'
      inputMode='numeric'
      min={1}
      max={MAX_MEALS}
      value={text}
      onChange={event => {
        const typed = event.target.valueAsNumber
        if (!Number.isFinite(typed) || typed < 1) {
          setText(event.target.value)
          return
        }
        const count = clampCount(typed)
        setText(String(count))
        onChange(count)
      }}
      onBlur={() => setText(String(value))}
      className='h-8 w-10 bg-transparent text-center text-base font-semibold [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none'
    />
  )
}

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
        <label htmlFor={`${id}-count`} className='text-sm font-medium'>
          How many meals?
        </label>
        <div className='inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-950/40 p-0.5'>
          <IconButton
            label='Fewer meals'
            icon={Minus}
            size='sm'
            disabled={plan.count <= 1}
            onClick={() => onChange({ count: clampCount(plan.count - 1) })}
          />
          <CountInput
            id={`${id}-count`}
            value={plan.count}
            onChange={count => onChange({ count })}
          />
          <IconButton
            label='More meals'
            icon={Plus}
            size='sm'
            disabled={plan.count >= MAX_MEALS}
            onClick={() => onChange({ count: clampCount(plan.count + 1) })}
          />
        </div>
      </div>

      {allTags.length > 0 && (
        <fieldset className='flex flex-col gap-3'>
          <legend className='text-sm font-medium'>
            Only recipes tagged{' '}
            <span className='font-normal text-slate-400'>(optional)</span>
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
                  className={cx(
                    'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400',
                    pressed
                      ? 'border-sky-400 bg-sky-400/15 text-sky-100'
                      : 'border-slate-600 text-slate-300 hover:border-slate-500 hover:bg-slate-700/50',
                  )}
                >
                  {pressed && <Check className='size-3.5' />}
                  {tag}
                </button>
              )
            })}
            {allTags.length > TAGS_SHOWN && (
              <button
                type='button'
                aria-expanded={showAllTags}
                onClick={() => setShowAllTags(shown => !shown)}
                className='rounded-full px-3 py-1 text-sm text-sky-300 hover:bg-sky-400/10 focus-visible:outline-2 focus-visible:outline-sky-400'
              >
                {showAllTags ? 'Fewer tags' : `All ${allTags.length} tags`}
              </button>
            )}
          </div>
          {tags.length > 1 && (
            <div
              role='radiogroup'
              aria-label='Recipes need'
              className='flex flex-wrap items-center gap-2 text-sm'
            >
              <span className='text-slate-400' aria-hidden>
                Recipes need
              </span>
              <div className='inline-flex rounded-lg border border-slate-600 p-0.5'>
                {MATCHES.map(({ value, label }) => (
                  <label key={value} className='relative'>
                    <input
                      type='radio'
                      name={`${id}-match`}
                      value={value}
                      checked={plan.match === value}
                      onChange={() => onChange({ match: value })}
                      className='peer sr-only'
                    />
                    <span className='block cursor-pointer rounded-md px-3 py-1 text-slate-300 peer-checked:bg-slate-600 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-sky-400'>
                      {label}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </fieldset>
      )}
    </div>
  )
}
