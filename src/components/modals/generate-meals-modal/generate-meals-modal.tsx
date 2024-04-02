import { type ChangeEvent, useRef, useState } from 'react'
import TextField from '@mui/material/TextField'
import { RecipeCard } from '@/components/recipe/recipe-card'
import { useMealGeneration } from '@/hooks/use-recipes'
import { Modal } from '../../common/modal'
import type { GenerateMealsProps } from './types'
import type { Recipe } from '@prisma/client'

export function GenerateMealsModal({ onClose, open = true }: Readonly<GenerateMealsProps>) {
  const { generator, limit } = useMealGeneration()
  const [generatedMeals, setGeneratedMeals] = useState<Recipe[]>([])
  const timer = useRef<NodeJS.Timeout>()

  const handleSetAmount = (event: ChangeEvent<HTMLInputElement>) => {
    clearTimeout(timer.current)

    timer.current = setTimeout(() => {
      setGeneratedMeals(generator(event.target.valueAsNumber))
    }, 500)
  }

  return (
    <Modal title='Generate Food Ideas' isOpen={open} onClose={onClose}>
      <TextField
        fullWidth
        type='number'
        label='Amount'
        inputMode='numeric'
        onChange={handleSetAmount}
        inputProps={{ max: limit, min: 0 }}
      />
      <div className='flex flex-col gap-2 justify-center'>
        {generatedMeals.map(meal => (
          <RecipeCard recipe={meal} key={meal.id} readonly />
        ))}
      </div>
    </Modal>
  )
}
