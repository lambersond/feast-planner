import { type ChangeEvent, useEffect, useRef, useState } from 'react'
import { TextInput } from '@/components/common/inputs/text'
import { Label } from '@/components/common/label'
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

  useEffect(() => {
    if (!open) setGeneratedMeals([])
  }, [open])

  if (!open) {
    return null
  }

  return (
    <Modal title='Generate Food Ideas' isOpen={open} onClose={onClose}>
      <Label text='Meal Count:'>
        <TextInput
          className='mb-2'
          inputProps={{
            type: 'number',
            defaultValue: 0,
            min: 0,
            max: limit,
            required: true,
          }}
          onChange={handleSetAmount}
        />
      </Label>
      <div className='flex flex-col gap-2 justify-center'>
        {generatedMeals.map(meal => (
          <RecipeCard recipe={meal} key={meal.id} readonly />
        ))}
      </div>
    </Modal>
  )
}
