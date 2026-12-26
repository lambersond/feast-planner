import type { ShrunkPhoto } from '@/utils/types'
import type { ChangeEvent } from 'react'

/** A photo picked to read, made smaller, with an id to take it out by. */
export type Photo = ShrunkPhoto & { id: number }

export type PhotoListProps = {
  photos: Photo[]
  disabled: boolean
  onRemove: (id: number) => void
}

export type PhotoPickerProps = {
  photos: Photo[]
  /** Whether the photos just picked are still being made smaller. */
  preparing: boolean
  /** Whether photos can't be added or taken out now, as while they're read. */
  disabled: boolean
  /** Told when photos are taken or chosen, from either file input. */
  onAdd: (event: ChangeEvent<HTMLInputElement>) => void
  onRemove: (id: number) => void
  /** What the photos are of, such as "the recipe", which names the inputs. */
  subject: string
}

/**
 * What came of sending photos to be read: the answer's body, or what to
 * tell the person.
 */
export type PostedPhotos =
  { ok: true; body: unknown } | { ok: false; message: string }
