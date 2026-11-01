import { X } from 'lucide-react'
import Image from 'next/image'
import type { PhotoListProps } from './types'

/** The photos to read, in order, each with a way to take it out. */
export function PhotoList({
  photos,
  disabled,
  onRemove,
}: Readonly<PhotoListProps>) {
  return (
    <ol aria-label='Photos to read' className='flex flex-wrap gap-3'>
      {photos.map((photo, index) => (
        <li key={photo.id} className='relative'>
          <Image
            src={photo.preview}
            alt={`Photo ${index + 1}`}
            width={80}
            height={80}
            unoptimized
            className='size-20 rounded-xl border border-border-light object-cover'
          />
          <button
            type='button'
            aria-label={`Remove photo ${index + 1}`}
            disabled={disabled}
            onClick={() => onRemove(photo.id)}
            className='absolute -top-2 -right-2 grid size-7 cursor-pointer place-items-center rounded-full border border-border-dark bg-paper text-text-secondary shadow-card transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed'
          >
            <X aria-hidden className='size-4' />
          </button>
        </li>
      ))}
    </ol>
  )
}
