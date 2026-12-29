import { ChevronRight, Package } from 'lucide-react'
import Link from 'next/link'
import { pantryHref } from '@/utils/pantry-page'
import type { PantryLinkProps } from './types'

/**
 * The way to the pantry from a page that leads to it, which the pantry
 * links back to.
 */
export function PantryLink({ from }: Readonly<PantryLinkProps>) {
  return (
    <Link
      href={pantryHref(from)}
      className='inline-flex min-h-11 items-center gap-2 self-start rounded-lg font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary'
    >
      <Package aria-hidden className='size-5' />
      Your pantry
      <ChevronRight aria-hidden className='size-4' />
    </Link>
  )
}
