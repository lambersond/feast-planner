import { CloudUpload } from 'lucide-react'
import type { WaitingTagProps } from './types'

// Marks a line whose change, made offline, is waiting on the device to be
// sent, in words as well as with the icon. Read after the line's name, as
// in "Milk, Waiting to sync".
export function WaitingTag({ id }: Readonly<WaitingTagProps>) {
  return (
    <span className='ml-2 inline-flex items-center gap-1 rounded-full bg-info/15 px-2 py-0.5 align-middle text-xs font-semibold text-text-secondary'>
      <CloudUpload aria-hidden className='size-3.5 shrink-0' />
      <span className='sr-only'>, </span>
      <span id={id}>Waiting to sync</span>
    </span>
  )
}
