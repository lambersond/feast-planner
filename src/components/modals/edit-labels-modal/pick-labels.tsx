import { useId, useState } from 'react'
import { Search } from 'lucide-react'
import { recipesPhrase } from '../utils'
import { findLabels } from './utils'
import { Alert, Button, ModalFooter } from '@/components/common'
import type { LabelOptionProps, PickLabelsProps } from './types'

// More labels than this are easier found with a search
const SEARCH_FROM = 12

function LabelOption({
  label,
  checked,
  first,
  onToggle,
}: Readonly<LabelOptionProps>) {
  return (
    <li>
      <label className='flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 transition-colors hover:bg-hover'>
        <input
          type='checkbox'
          checked={checked}
          onChange={onToggle}
          aria-label={`${label.tag}, ${recipesPhrase(label.count)}`}
          // The step's first control, as the step shows
          autoFocus={first}
          className='size-5 shrink-0 cursor-pointer accent-primary'
        />
        {/* Labels can be long without a space */}
        <span className='min-w-0 flex-1 wrap-anywhere'>{label.tag}</span>
        <span className='text-sm text-text-secondary tabular-nums'>
          {label.count}
        </span>
      </label>
    </li>
  )
}

/**
 * The first step: every label in the library, A to Z, with how many recipes
 * have it, to tick the ones to change. A search finds them when there are
 * many, keeping the ones ticked in view.
 */
export function PickLabels({
  labels,
  picked,
  problem,
  onToggle,
  onNext,
  onCancel,
}: Readonly<PickLabelsProps>) {
  const headingId = useId()
  const [search, setSearch] = useState('')
  // Those ticked as the search last changed stay in view, so one unticked
  // doesn't vanish from under the pointer
  const [ticked, setTicked] = useState<string[]>([])
  const searchable = labels.length > SEARCH_FROM
  const shown = findLabels(labels, ticked, search)

  const find = (text: string) => {
    setSearch(text)
    setTicked(picked)
  }

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-3'>
      <div>
        <h2 id={headingId} className='font-display text-xl'>
          Pick labels
        </h2>
        <p className='text-sm text-text-secondary'>
          Tick the labels to change or remove on your recipes.
        </p>
      </div>
      {searchable && (
        <div className='relative'>
          <Search
            aria-hidden
            className='pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-text-secondary'
          />
          <input
            type='search'
            aria-label='Find a label'
            placeholder='Find a label'
            value={search}
            autoFocus
            onChange={event => find(event.target.value)}
            onKeyDown={event => {
              // Escape clears the search, rather than closing the dialog
              if (event.key === 'Escape' && search) {
                event.preventDefault()
                find('')
              }
            }}
            className='block h-11 w-full rounded-xl border border-border-light bg-paper pr-3 pl-10 text-text-primary outline-none placeholder:text-text-secondary focus:border-primary'
          />
        </div>
      )}
      {shown.length > 0 ? (
        <ul aria-label='Labels' className='flex flex-col'>
          {shown.map((label, index) => (
            <LabelOption
              key={label.tag}
              label={label}
              checked={picked.includes(label.tag)}
              first={!searchable && index === 0}
              onToggle={() => onToggle(label.tag)}
            />
          ))}
        </ul>
      ) : (
        <p className='py-4 text-center text-text-secondary'>
          {`No labels match “${search.trim()}”`}
        </p>
      )}
      {problem && <Alert tone='error'>{problem}</Alert>}
      <ModalFooter>
        <Button variant='secondary' onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={onNext}>Next</Button>
      </ModalFooter>
    </section>
  )
}
