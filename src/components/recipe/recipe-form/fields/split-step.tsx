import { Scissors } from 'lucide-react'
import { useWatch } from 'react-hook-form'
import { useRecipeForm } from './use-recipe-form'
import { Button } from '@/components/common/button'
import { splitStep } from '@/utils/recipe-lines'
import type { SplitStepProps } from './types'

// Offers to split a step that reads as several, as a method imported or
// saved as one paragraph does, into those steps
export function SplitStep({ index, onSplit }: Readonly<SplitStepProps>) {
  const { control } = useRecipeForm()
  const text = useWatch({ control, name: `steps.${index}.text` })
  if (splitStep(text ?? '').parts.length < 2) return

  return (
    <Button
      variant='ghost'
      size='sm'
      icon={Scissors}
      aria-label={`Split step ${index + 1} into steps`}
      className='-ml-3 min-h-11'
      onClick={onSplit}
    >
      Split into steps
    </Button>
  )
}
