import { ChevronLeft } from 'lucide-react'
import { Button } from '@/components/common'
import type { AllWaysButtonProps } from './types'

/** Back to the tiles of the ways to add a recipe. */
export function AllWaysButton({
  disabled,
  onClick,
}: Readonly<AllWaysButtonProps>) {
  return (
    <Button
      variant='ghost'
      icon={ChevronLeft}
      disabled={disabled}
      onClick={onClick}
      className='-ml-2.5 min-h-11 self-start'
    >
      All ways
    </Button>
  )
}
