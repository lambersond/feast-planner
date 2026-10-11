import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { PAGE_MAP } from './constants'

const pages = Object.values(PAGE_MAP)

// Phones reach these pages through the account menu instead
export default function Navigation() {
  const path = usePathname()

  return (
    <nav aria-label='Main' className='hidden md:block'>
      <ul className='flex items-center gap-1'>
        {pages.map(({ href, label, key }) => (
          <li key={key}>
            <Link
              href={href}
              aria-current={href === path ? 'page' : undefined}
              className='rounded-lg px-2 py-2 font-medium whitespace-nowrap text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary aria-[current=page]:text-primary lg:px-3'
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
