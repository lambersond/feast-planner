import { BookOpen, Plus } from 'lucide-react'
import { Button } from '@/components/common'
import { useModals } from '@/hooks/use-modals'

/** What the library shows before there are any recipes, to add the first. */
export function EmptyLibrary() {
  const { openModal } = useModals()

  return (
    <div className='flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border-dark px-6 py-16 text-center'>
      <BookOpen className='size-12 text-text-tertiary' />
      <div>
        <h2 className='text-xl font-semibold'>No recipes yet</h2>
        <p className='mt-1 max-w-sm text-text-secondary'>
          Paste a link from any recipe site or Pinterest and Feast Planner saves
          the ingredients and steps for you.
        </p>
      </div>
      <Button
        size='lg'
        icon={Plus}
        onClick={() => openModal('RecipeModal', {})}
      >
        Add your first recipe
      </Button>
    </div>
  )
}
