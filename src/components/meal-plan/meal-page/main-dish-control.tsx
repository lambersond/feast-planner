import { Star } from 'lucide-react'
import { Button } from '@/components/common'
import type { MainDishControlProps } from './types'

/**
 * Beside a dish's actions on its meal's page: that it's the main dish, or
 * a button to make it so, unless it's been cooked.
 */
export function MainDishControl({
  main,
  canMake,
  making,
  onMakeMain,
}: Readonly<MainDishControlProps>) {
  if (main) {
    return (
      <p className='inline-flex min-h-12 items-center gap-2 font-semibold text-text-secondary'>
        <Star aria-hidden className='size-4 fill-current text-primary' />
        Main dish
      </p>
    )
  }
  if (!canMake) return

  return (
    <Button
      variant='secondary'
      size='lg'
      icon={Star}
      disabled={making}
      onClick={onMakeMain}
    >
      Make main dish
    </Button>
  )
}
