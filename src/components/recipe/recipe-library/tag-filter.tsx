import clsx from 'clsx'
import type { TagButtonProps, TagFilterProps } from './types'

// The most used tags get buttons. Search still finds every tag.
const TAGS_SHOWN = 9

function TagButton({
  label,
  count,
  pressed,
  onClick,
}: Readonly<TagButtonProps>) {
  return (
    <button
      type='button'
      aria-pressed={pressed}
      onClick={onClick}
      className={clsx(
        'inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        pressed
          ? 'border-text-primary bg-text-primary text-page'
          : 'border-border-dark text-text-primary hover:bg-hover',
      )}
    >
      {label} <span className='text-sm tabular-nums opacity-75'>{count}</span>
    </button>
  )
}

/**
 * Buttons for All and the most used tags, to filter the recipes by one.
 * Pressing the chosen tag again shows them all.
 */
export function TagFilter({
  counts,
  total,
  tag,
  onChange,
}: Readonly<TagFilterProps>) {
  // Scrolls sideways on phones, edge to edge, rather than wrapping
  return (
    <div
      role='group'
      aria-label='Filter by tag'
      className='-mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0'
    >
      <TagButton
        label='All'
        count={total}
        pressed={!tag}
        onClick={() => onChange()}
      />
      {counts.slice(0, TAGS_SHOWN).map(({ tag: name, count }) => (
        <TagButton
          key={name}
          label={name}
          count={count}
          pressed={tag === name}
          onClick={() => onChange(tag === name ? undefined : name)}
        />
      ))}
    </div>
  )
}
