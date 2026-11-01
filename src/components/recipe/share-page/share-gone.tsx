import { Link2Off } from 'lucide-react'
import Link from 'next/link'
import { buttonStyles } from '@/components/common/button'

/**
 * For a share link that ended, was stopped or never was, all alike, so
 * nobody can tell which links were made.
 */
export function ShareGone() {
  return (
    <section className='flex w-full max-w-xl flex-col items-start gap-4 pt-16'>
      <Link2Off aria-hidden className='size-10 text-text-tertiary' />
      <h1 className='font-display text-3xl'>
        This link has expired or was turned off.
      </h1>
      <p className='text-text-secondary'>Ask whoever sent it for a new one.</p>
      <Link href='/' className={buttonStyles({ variant: 'secondary' })}>
        Go to Feast Planner
      </Link>
    </section>
  )
}
