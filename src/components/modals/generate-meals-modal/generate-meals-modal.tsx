import { type ChangeEvent, useRef, useState } from 'react'
import TextField from '@mui/material/TextField'
import { Modal } from '../../common/modal'
import { RecipeCard } from '@/components/recipe/recipe-card'
import { useModals } from '@/hooks/use-modals'
import { useMealGeneration } from '@/hooks/use-recipes'
import type { GenerateMealsProps } from './types'
import type { RecipeSummary } from '@/schemas/recipe-schema'

export function GenerateMealsModal({ open }: Readonly<GenerateMealsProps>) {
  const { generator, limit } = useMealGeneration()
  const [generatedMeals, setGeneratedMeals] = useState<RecipeSummary[]>([])
  const timer = useRef<NodeJS.Timeout>(undefined)
  const { closeModal } = useModals()

  const handleSetAmount = (event: ChangeEvent<HTMLInputElement>) => {
    clearTimeout(timer.current)

    timer.current = setTimeout(() => {
      setGeneratedMeals(generator(event.target.valueAsNumber))
    }, 500)
  }

  const onClose = () => {
    closeModal('GenerateMealsModal')
  }

  return (
    <Modal title='Generate Meal Plans' isOpen={open} onClose={onClose}>
      <TextField
        fullWidth
        type='number'
        label='Meal Count'
        inputMode='numeric'
        onChange={handleSetAmount}
        slotProps={{
          htmlInput: { max: limit, min: 0 },
        }}
      />
      <div className='flex flex-col gap-2 items-center p-2'>
        {generatedMeals.map(meal => (
          <RecipeCard
            recipe={meal}
            key={meal.id}
            readonly
            onNavigate={onClose}
          />
        ))}
      </div>
    </Modal>
  )
}
