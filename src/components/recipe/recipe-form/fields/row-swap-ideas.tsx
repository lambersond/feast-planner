import {
  type KeyboardEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { X } from 'lucide-react'
import { useWatch } from 'react-hook-form'
import { AI_NOTE } from '../../swap-ideas/constants'
import { SwapGoalButtons } from '../../swap-ideas/swap-goal-buttons'
import { SwapIdea } from '../../swap-ideas/swap-idea'
import { useSwapIdeas } from '../../swap-ideas/use-swap-ideas'
import { ideaKey, ideasSaid } from '../../swap-ideas/utils'
import { AddIdea } from './add-idea'
import { useRecipeForm } from './use-recipe-form'
import { addState, hasRoomForSwap, ideasHeading, sameAsSaved } from './utils'
import { Alert } from '@/components/common/alert'
import { RECIPE_LIMITS } from '@/constants'
import type { RowSwapIdeasProps } from './types'
import type { SwapGoal } from '../../swap-ideas/types'

const INTRO =
  'Add puts one in this ingredient’s swaps. Save the recipe to keep it.'
// AI is asked about the saved line, so not about words since changed
const SAVE_FIRST = 'Save the recipe to get swap ideas for this ingredient.'
const FULL = `This ingredient has ${RECIPE_LIMITS.swaps} swaps, the most it can have.`

/**
 * Swap ideas from AI for an ingredient row of a saved recipe, opened under
 * it from its menu: healthier or other options for the saved line, each
 * with Add, which puts it in the row's swaps until the recipe's saved. Only
 * while the row's amount and name are the saved line's. Focus goes into it
 * as it opens, and ✕ or Escape closes it.
 */
export function RowSwapIdeas({
  recipeId,
  index,
  answers,
  onAdd,
  onClose,
}: Readonly<RowSwapIdeasProps>) {
  const { control, formState } = useRecipeForm()
  const [quantity, name, swaps = []] = useWatch({
    control,
    name: [
      `ingredients.${index}.quantity`,
      `ingredients.${index}.name`,
      `ingredients.${index}.swaps`,
    ],
  })
  const saved = formState.defaultValues?.ingredients?.[index]
  const canAsk = sameAsSaved({ quantity, name }, saved)
  const swapIdeas = useSwapIdeas(recipeId, answers)
  const { offline, ask, goalRef } = swapIdeas
  // The place the row last asked about. What that ask gives, its wait, its
  // answer or why there's none, shows only while the row's still there, not
  // once the rows around it move it to another saved line's place
  const [askedAt, setAskedAt] = useState<number>()
  const here = askedAt === index
  const asking = here ? swapIdeas.asking : undefined
  const shown = here ? swapIdeas.shown : undefined
  const error = here ? swapIdeas.error : undefined
  const headingId = useId()
  const goalsRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const ideas = shown?.ideas ?? []
  const full = !hasRoomForSwap(swaps)
  // Said as it goes, and seen when there are no ideas
  const said = ideasSaid(asking !== undefined, shown)
  const none = shown !== undefined && ideas.length === 0

  // Focus goes in as it opens, before its menu closes, which would take it
  // back otherwise: to Healthier, or to ✕ when the line can't be asked
  // about, or offline, where Healthier waits
  useLayoutEffect(() => {
    const first =
      goalsRef.current?.querySelector<HTMLButtonElement>(
        'button:not(:disabled)',
      ) ?? closeRef.current
    first?.focus()
  }, [])

  const askFor = (goal: SwapGoal) => {
    setAskedAt(index)
    return ask(goal, [saved?.name ?? ''], index)
  }

  // Escape closes the panel, not the whole recipe
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    onClose()
  }

  return (
    <section
      aria-labelledby={headingId}
      onKeyDown={onKeyDown}
      className='flex flex-col gap-3 rounded-xl border border-border-light p-3'
    >
      <div className='flex items-start justify-between gap-2'>
        <h3
          id={headingId}
          className='min-w-0 pt-2.5 font-semibold text-text-primary'
        >
          {ideasHeading(name, index)}
        </h3>
        <button
          ref={closeRef}
          type='button'
          aria-label={`Close swap ideas for ingredient ${index + 1}`}
          onClick={onClose}
          className='grid h-11 w-8 shrink-0 cursor-pointer place-items-center rounded-xl text-text-secondary transition-colors hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
        >
          <X aria-hidden className='size-5' />
        </button>
      </div>
      {!canAsk && <p className='text-text-secondary'>{SAVE_FIRST}</p>}
      {canAsk && (
        <>
          <p className='text-sm text-text-secondary'>{INTRO}</p>
          <div ref={goalsRef}>
            <SwapGoalButtons
              pressed={shown?.goal}
              asking={asking}
              offline={offline}
              goalRef={goalRef}
              onAsk={askFor}
            />
          </div>
          <p
            aria-live='polite'
            className={none ? 'text-text-secondary' : 'sr-only'}
          >
            {said}
          </p>
          {error && <Alert tone='error'>{error}</Alert>}
        </>
      )}
      {canAsk && ideas.length > 0 && (
        <>
          {full && <p className='text-text-secondary'>{FULL}</p>}
          <ul className='flex flex-col divide-y divide-border-light'>
            {ideas.map(idea => (
              <SwapIdea key={ideaKey(idea)} idea={idea}>
                <AddIdea
                  idea={idea}
                  state={addState(idea.use, swaps)}
                  onAdd={onAdd}
                />
              </SwapIdea>
            ))}
          </ul>
          <p className='text-sm text-text-secondary'>{AI_NOTE}</p>
        </>
      )}
    </section>
  )
}
