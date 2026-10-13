import clsx from 'clsx'
import { CalendarDays, Plus } from 'lucide-react'
import Link from 'next/link'
import { Button, buttonStyles } from '@/components/common/button'
import { useModals } from '@/hooks/use-modals'

// Icons only on phones, and on tablets where the navigation needs the room.
// The labels stay readable to screen readers.
const COMPACT = 'max-sm:w-10 max-sm:px-0 md:max-lg:w-10 md:max-lg:px-0'
const LABEL = 'max-sm:sr-only md:max-lg:sr-only'

export default function Actions() {
  const { openModal } = useModals()

  return (
    <>
      <Link
        href='/plan'
        className={clsx(buttonStyles({ variant: 'secondary' }), COMPACT)}
      >
        <CalendarDays aria-hidden className='size-4' />
        <span className={LABEL}>Plan meals</span>
      </Link>
      <Button
        icon={Plus}
        className={COMPACT}
        onClick={() => openModal('RecipeModal', {})}
      >
        <span className={LABEL}>Add recipe</span>
      </Button>
    </>
  )
}
