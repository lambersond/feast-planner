import { useId } from 'react'
import Image from 'next/image'
import type { ShrunkPhoto } from '@/utils/shrink-photo'

type PhotosReadProps = {
  /** The photos the recipe was read from, in the order they were read. */
  photos: readonly ShrunkPhoto[]
  onChoose: (photo: ShrunkPhoto) => void
  disabled?: boolean
}

/**
 * The photos a recipe was read from, offered as its photo. Only offered:
 * most are pages of text, so none is ever chosen for you.
 */
export function PhotosRead({
  photos,
  onChoose,
  disabled = false,
}: Readonly<PhotosReadProps>) {
  const headingId = useId()

  return (
    <div className='flex flex-col gap-2'>
      <p id={headingId} className='text-sm text-text-secondary'>
        Use one of the photos you read
      </p>
      <ol aria-labelledby={headingId} className='flex flex-wrap gap-3'>
        {photos.map((photo, index) => (
          // Keyed by place, as they're never added to or put in another order
          <li key={index}>
            <button
              type='button'
              disabled={disabled}
              onClick={() => onChoose(photo)}
              className='block cursor-pointer rounded-xl transition-opacity hover:not-disabled:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50'
            >
              {/* The button's only content, so its words name the button */}
              <Image
                src={photo.preview}
                alt={`Use photo ${index + 1}`}
                width={80}
                height={80}
                unoptimized
                className='size-20 rounded-xl border border-border-light object-cover'
              />
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
