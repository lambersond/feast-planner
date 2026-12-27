import { notFound } from 'next/navigation'
import { SupportMenu } from './support-menu'
import { supportConfigured } from '@/server/support'
import type { Metadata } from 'next'

// Named only once Stripe's keys are set, so the 404 doesn't carry the
// page's title. Read when the site is built, like the page
export function generateMetadata(): Metadata {
  if (!supportConfigured()) return {}

  return {
    title: 'Support Feast Planner | Feast Planner',
    description:
      'Everything in Feast Planner is free. If it helps you, you can support it.',
  }
}

// Built ahead of time, so Stripe's keys are read when the site is built and
// "not found" is a real 404. Drawn on each visit, the loading screen would
// go first and lock in a 200; this makes the build fail if that creeps in
export const dynamic = 'error'

// The ways to support Feast Planner, which is free, once Stripe's keys are
// set. The footer links here
export default function SupportPage() {
  if (!supportConfigured()) notFound()

  return (
    <div className='flex w-full max-w-160 flex-col gap-6 py-8 sm:gap-7 sm:py-12'>
      <header className='flex flex-col gap-2.5 text-center text-balance sm:gap-3'>
        <h1 className='font-display text-3xl leading-tight sm:text-[2.5rem]'>
          Support Feast Planner
        </h1>
        <p className='text-[1.0625rem] font-semibold sm:text-lg'>
          Everything in Feast Planner is free. Nothing is locked behind support.
        </p>
        <p className='text-text-secondary sm:text-[1.0625rem]'>
          If it helps you, and you can afford to, you can support it.
        </p>
      </header>
      <SupportMenu />
    </div>
  )
}
