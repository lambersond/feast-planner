import { X } from 'lucide-react'
import type { TagListProps } from './types'

export function TagList({ label, tags, onRemove }: Readonly<TagListProps>) {
  return (
    <ul aria-label={label} className='flex flex-wrap gap-1.5'>
      {tags.map(tag => (
        <li
          key={tag}
          className='inline-flex items-center gap-0.5 rounded-full bg-tertiary py-0.5 pr-0.5 pl-2.5 text-xs font-medium text-text-primary'
        >
          {tag}
          <button
            type='button'
            aria-label={`Remove ${tag}`}
            onClick={() => onRemove(tag)}
            className='cursor-pointer rounded-full p-1 text-text-secondary hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
          >
            <X className='size-3' />
          </button>
        </li>
      ))}
    </ul>
  )
}
