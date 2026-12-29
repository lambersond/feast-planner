'use client'

import { Heart } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useVisitorYear } from './use-visitor-year'
import type { SiteFooterProps } from './types'

const PAGES = [
  { href: '/about', label: 'About' },
  { href: '/privacy', label: 'Privacy policy' },
]

// The pages it's on: home, and the account page. Every other page leaves
// it out, so their own controls have the end of the page
const SHOWN_ON = new Set(['/', '/account'])

const LINK =
  'inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 focus-visible:outline-2 focus-visible:outline-primary'
const PAGE_LINK = `${LINK} hover:text-text-primary`
const SUPPORT_LINK = `${LINK} font-semibold text-primary underline-offset-2 hover:underline`

/**
 * At the end of home and the account page: whose it is, and links to About,
 * the privacy policy and, once support is set up, the support page. None of
 * them is a page it's on, so none is marked as the current one.
 */
export function SiteFooter({ supportLink }: Readonly<SiteFooterProps>) {
  const path = usePathname()
  const year = useVisitorYear()

  if (!SHOWN_ON.has(path)) return

  const copyright =
    year === undefined
      ? 'Copyright © Feast Planner.'
      : `Copyright © Feast Planner ${year}.`

  return (
    <footer className='mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 print:hidden'>
      {/* The links come first: above the copyright on a phone, and on its
          right on a larger screen. With a mouse, there's room below for
          "Save from anywhere", which floats at the bottom right */}
      <div className='flex flex-col gap-1 border-t border-border-light pt-2.5 pb-6 text-text-secondary pointer-fine:pb-24 md:flex-row-reverse md:items-center md:justify-between md:gap-6 md:pt-4.5'>
        <nav aria-label='Footer' className='-mx-2 flex flex-wrap'>
          {PAGES.map(({ href, label }) => (
            <Link key={href} href={href} className={PAGE_LINK}>
              {label}
            </Link>
          ))}
          {supportLink && (
            <Link href='/support' className={SUPPORT_LINK}>
              <Heart aria-hidden className='size-4' />
              Support the Product
            </Link>
          )}
        </nav>
        <p className='text-sm text-text-tertiary md:text-base md:text-text-secondary'>
          {copyright}
        </p>
      </div>
    </footer>
  )
}
