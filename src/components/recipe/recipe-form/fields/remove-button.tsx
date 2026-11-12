import { X } from 'lucide-react'
import { IconButton } from '@/components/common/button'
import type { RemoveButtonProps } from './types'

/**
 * Removes a row of a list, or a heading: as tall as a finger needs, and
 * narrow, so the row's field keeps its width.
 */
export function RemoveButton({ label, onClick }: Readonly<RemoveButtonProps>) {
  return (
    <IconButton
      icon={X}
      label={label}
      intent='normal'
      className='min-h-11 min-w-8 shrink-0 justify-center'
      onClick={onClick}
    />
  )
}
