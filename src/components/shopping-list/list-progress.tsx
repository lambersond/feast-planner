import type { ListProgressProps } from './types'

// How much of the list is checked off, as a bar and in words
export function ListProgress({ done, total }: Readonly<ListProgressProps>) {
  return (
    <div className='flex items-center gap-3'>
      <div
        aria-hidden
        className='h-1.5 flex-1 overflow-hidden rounded-full bg-tertiary'
      >
        <div
          className='h-full rounded-full bg-primary transition-[width]'
          style={{ width: `${(done / total) * 100}%` }}
        />
      </div>
      <p aria-live='polite' className='text-sm font-semibold whitespace-nowrap'>
        {`${done} of ${total} checked off`}
      </p>
    </div>
  )
}
