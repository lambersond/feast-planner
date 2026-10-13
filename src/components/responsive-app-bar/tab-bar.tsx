'use client'

import clsx from 'clsx'
import {
  BookOpen,
  Calendar,
  type LucideIcon,
  ShoppingCart,
  Utensils,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { PAGE_MAP } from './sections/constants'
import type { AppBarItem, Page } from './sections/types'

const pages = Object.values(PAGE_MAP)

const ICONS: Record<Page, LucideIcon> = {
  'meal-plan': Utensils,
  week: Calendar,
  'my-recipes': BookOpen,
  'shopping-list': ShoppingCart,
}

// Pages that belong under a tab, though the tab doesn't lead to them
const WITHIN: Partial<Record<Page, string>> = { 'my-recipes': '/recipes/' }

function currentFor({ key, href }: AppBarItem<Page>, path: string) {
  if (path === href) return 'page'
  if (WITHIN[key] && path.startsWith(WITHIN[key])) return 'true'
}

/**
 * On phones, the main pages as tabs along the bottom of the screen, where
 * a thumb reaches them. Larger screens have them in the app bar instead.
 */
export function TabBar() {
  const { status } = useSession()
  const path = usePathname()

  if (status !== 'authenticated') return
  // The planner has its own bar along the bottom
  if (path === '/plan') return

  return (
    <>
      {/* Room at the end of the page, so the bar never covers it */}
      <div
        aria-hidden
        className='h-[calc(3.9375rem+max(0.625rem,env(safe-area-inset-bottom)))] md:hidden'
      />
      <nav
        aria-label='Main'
        className='fixed inset-x-0 bottom-0 z-40 border-t border-border-light bg-appbar/95 px-2 pt-1.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden'
      >
        <ul className='mx-auto flex max-w-md'>
          {pages.map(page => {
            const Icon = ICONS[page.key]
            const current = currentFor(page, path)

            return (
              <li key={page.key} className='flex-1'>
                <Link
                  href={page.href}
                  aria-current={current}
                  className={clsx(
                    'group flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-xs focus-visible:outline-2 focus-visible:outline-primary',
                    current
                      ? 'font-bold text-text-primary'
                      : 'font-semibold text-text-secondary',
                  )}
                >
                  <span
                    className={clsx(
                      'grid h-7.5 w-14 place-items-center rounded-full transition-colors',
                      current
                        ? 'bg-primary text-on-primary'
                        : 'group-hover:bg-hover group-hover:text-text-primary',
                    )}
                  >
                    <Icon aria-hidden className='size-5' />
                  </span>
                  {page.shortLabel}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
