import { atHomeDetail } from './at-home'
import { BUY_IT_NAME } from './constants'
import { JustYouTag } from './just-you-tag'
import { Button } from '@/components/common'
import type { AtHomeRowProps } from './types'

// Something the pantry has that the lists need, once for both lists: how
// much the household's needs, and the person's own beside it, as in "Olive
// oil, 2 tbsp, Just you: 1 tbsp", the recipes that need it, and Buy it to
// move it to what's to buy. It has no checkbox, as it isn't to buy. Buy it
// is named so where focus goes after one's bought can find the next.
export function AtHomeRow({ row, onBuyIt }: Readonly<AtHomeRowProps>) {
  const { amount, justYou, ownAmount, recipes } = atHomeDetail(row)

  return (
    <li className='flex min-h-14 items-center gap-3 py-2'>
      {/* Names people add can be long without a space */}
      <span className='flex min-w-0 flex-1 flex-col leading-snug wrap-anywhere'>
        <span className='text-[1.0625rem]'>
          <span className='font-semibold'>{row.name}</span>
          {amount && (
            <span className='text-text-secondary'>{`, ${amount}`}</span>
          )}
          {justYou && <JustYouTag />}
          {ownAmount && (
            <span className='whitespace-nowrap text-text-secondary'>{`: ${ownAmount}`}</span>
          )}
        </span>
        {recipes && (
          <span className='text-[0.8125rem] text-text-tertiary'>{recipes}</span>
        )}
      </span>
      <Button
        name={BUY_IT_NAME}
        value={row.key}
        variant='secondary'
        aria-label={`Buy it: ${row.name}, move it to To buy and take it out of your pantry`}
        onClick={event => onBuyIt(row, event.currentTarget)}
        className='shrink-0'
      >
        Buy it
      </Button>
    </li>
  )
}
