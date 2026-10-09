import { LoaderCircle } from 'lucide-react'
import { cx } from '@/utils/cx'

/** A small spinner that tells screen readers what is loading. */
export function Spinner({
  label = 'Loading',
  className,
}: Readonly<{ label?: string; className?: string }>) {
  return (
    <span role='status' className={cx('inline-flex text-slate-400', className)}>
      <LoaderCircle className='size-6 animate-spin' />
      <span className='sr-only'>{label}</span>
    </span>
  )
}
