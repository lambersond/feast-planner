import { CalendarDays, Plus } from 'lucide-react'
import { Button } from '@/components/common/button'
import { useModals } from '@/hooks/use-modals'

// Icons only on phones; the labels stay readable to screen readers
const COMPACT = 'max-sm:w-10 max-sm:px-0'

export default function Actions() {
  const { openModal } = useModals()

  return (
    <>
      <Button
        variant='secondary'
        icon={CalendarDays}
        className={COMPACT}
        onClick={() => openModal('GenerateMealsModal', {})}
      >
        <span className='max-sm:sr-only'>Plan meals</span>
      </Button>
      <Button
        icon={Plus}
        className={COMPACT}
        onClick={() => openModal('RecipeModal', {})}
      >
        <span className='max-sm:sr-only'>Add recipe</span>
      </Button>
    </>
  )
}
