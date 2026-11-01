import { Lock } from 'lucide-react'

/**
 * Why a recipe stays private, with a lock, where its maker would otherwise
 * make it public.
 */
export function StaysPrivate({ reason }: Readonly<{ reason: string }>) {
  return (
    <p className='inline-flex items-center gap-1.5 text-sm text-text-secondary'>
      <Lock aria-hidden className='size-4 shrink-0' />
      {reason}
    </p>
  )
}
