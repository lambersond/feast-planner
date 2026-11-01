'use client'

import Link from 'next/link'

// Drawn in the browser, so the year is the visitor's, not the year home was
// built
export function WelcomeFooter() {
  return (
    <footer className='mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border-light pt-6 text-text-secondary'>
      <p>{`Copyright © Feast Planner ${new Date().getFullYear()}.`}</p>
      <nav aria-label='Footer' className='-mx-2 flex gap-2'>
        <Link
          href='/about'
          className='inline-flex min-h-11 items-center rounded-lg px-2 hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
        >
          About
        </Link>
        <Link
          href='/privacy'
          className='inline-flex min-h-11 items-center rounded-lg px-2 hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
        >
          Privacy policy
        </Link>
      </nav>
    </footer>
  )
}
