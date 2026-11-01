import { CalendarPlus, ShoppingCart } from 'lucide-react'
import Link from 'next/link'
import { buttonStyles } from '@/components/common'

// Nothing planned, and nothing added, with the way to plan
export function EmptyList() {
  return (
    <div className='flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border-dark px-6 py-16 text-center'>
      <ShoppingCart className='size-12 text-text-tertiary' />
      <div>
        <h2 className='text-xl font-semibold'>Nothing to shop for yet</h2>
        <p className='mt-1 max-w-sm text-text-secondary'>
          Plan some meals, and your shopping list fills in from their recipes.
          You can add other things above.
        </p>
      </div>
      <Link href='/plan' className={buttonStyles({ size: 'lg' })}>
        <CalendarPlus aria-hidden className='size-5' />
        Plan meals
      </Link>
    </div>
  )
}
