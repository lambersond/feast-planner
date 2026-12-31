import { GOAL_LABELS } from './constants'
import { Button } from '@/components/common'
import { SWAP_GOALS } from '@/constants'
import { OFFLINE_MESSAGE } from '@/constants/offline'
import type { SwapGoalButtonsProps } from './types'

// The goal whose answer is shown is filled in, as a chosen tag is, so it's
// seen as well as told, and stays filled under the pointer
const PRESSED =
  'aria-pressed:border-text-primary aria-pressed:bg-text-primary aria-pressed:text-page aria-pressed:hover:not-disabled:bg-text-primary'

/**
 * Healthier and Other options, which ask for swap ideas: the one whose
 * answer is shown is pressed, and while one asks it spins and both wait,
 * as they do while something else finishes. They need the internet.
 */
export function SwapGoalButtons({
  pressed,
  asking,
  offline,
  waiting = false,
  goalRef,
  onAsk,
}: Readonly<SwapGoalButtonsProps>) {
  return (
    <div className='flex flex-wrap gap-2'>
      {SWAP_GOALS.map(goal => (
        <Button
          key={goal}
          ref={goalRef(goal)}
          variant='secondary'
          className={PRESSED}
          aria-pressed={pressed === goal}
          loading={asking === goal}
          disabled={offline || waiting || asking !== undefined}
          title={offline ? OFFLINE_MESSAGE : undefined}
          onClick={() => onAsk(goal)}
        >
          {GOAL_LABELS[goal]}
        </Button>
      ))}
    </div>
  )
}
