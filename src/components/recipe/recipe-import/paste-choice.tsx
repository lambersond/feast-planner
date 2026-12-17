import { choiceQuestion } from './paste-reader/messages'
import { Alert, Button } from '@/components/common'
import type { PasteChoiceProps } from './types'

/**
 * A choice of the recipes in a paste that has several different ones, such
 * as a cake and its frosting: each on its own, or all of them as one.
 */
export function PasteChoice({ choices, onChoose }: Readonly<PasteChoiceProps>) {
  // The last choice is all of them as one
  const recipes = choices.length - 1

  return (
    <Alert
      tone='info'
      title={choiceQuestion(recipes)}
      action={
        <div className='flex flex-wrap gap-2'>
          {choices.map((choice, index) => (
            <Button
              key={choice.label}
              variant='secondary'
              size='sm'
              onClick={() => onChoose(index)}
              // A long title wraps rather than running off a phone's screen
              className='h-auto! min-h-11 max-w-full py-2 text-left whitespace-normal!'
            >
              {choice.label}
            </Button>
          ))}
        </div>
      }
    />
  )
}
