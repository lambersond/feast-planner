import clsx from 'clsx'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useOpenedFrom } from '../use-opened-from'
import { currentFor } from '../utils'
import { PAGE_MAP } from './constants'

const pages = Object.values(PAGE_MAP)

// Phones reach these pages through the tab bar along the bottom instead
export default function Navigation() {
  const path = usePathname()
  const from = useOpenedFrom(path)

  return (
    <nav aria-label='Main' className='hidden md:block'>
      <ul className='flex items-center gap-1'>
        {pages.map(page => {
          const current = currentFor(page, path, from)

          return (
            <li key={page.key}>
              <Link
                href={page.href}
                aria-current={current}
                className={clsx(
                  'flex min-h-11 items-center rounded-lg px-2 whitespace-nowrap decoration-primary decoration-2 underline-offset-[10px] transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary lg:px-3',
                  current
                    ? 'font-semibold text-text-primary underline'
                    : 'font-medium text-text-secondary',
                )}
              >
                {page.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
