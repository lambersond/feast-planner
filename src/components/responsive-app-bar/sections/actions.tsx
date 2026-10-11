import { CalendarDays, Plus } from 'lucide-react'
import { Button } from '@/components/common/button'
import { useModals } from '@/hooks/use-modals'

// Icons only on phones, and on tablets where the navigation needs the room.
// The labels stay readable to screen readers.
const COMPACT = 'max-sm:w-10 max-sm:px-0 md:max-lg:w-10 md:max-lg:px-0'
const LABEL = 'max-sm:sr-only md:max-lg:sr-only'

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
        <span className={LABEL}>Plan meals</span>
      </Button>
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
