import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { PAGE_MAP } from './constants'

const pages = Object.values(PAGE_MAP)

// Phones reach these pages through the logo, which links to My recipes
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
              className='rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400 aria-[current=page]:text-sky-300'
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
