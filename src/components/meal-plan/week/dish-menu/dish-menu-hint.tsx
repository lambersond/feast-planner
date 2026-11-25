import { Pointer } from 'lucide-react'
import { useMediaQuery } from '@/hooks/use-media-query'

// A finger, rather than a mouse
const TOUCH = '(pointer: coarse)'

/** How to open a dish's menu, by touch or with a mouse. */
export function DishMenuHint() {
  const touch = useMediaQuery(TOUCH)

  return (
    <p className='-mt-4 flex items-center gap-2 text-sm text-text-secondary'>
      <Pointer aria-hidden className='size-4 shrink-0' />
      {touch
        ? 'Long-press a dish to move it, remove it or make it the main dish.'
        : 'Right-click a dish to move it, remove it or make it the main dish.'}
    </p>
  )
}
