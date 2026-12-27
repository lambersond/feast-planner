import { TIER_NOTES } from './constants'
import { AMOUNT, DISH, LEADER, NOTE, PRICE } from './styles'
import { perLabel, tierPrice } from './utils'
import { SUPPORT_PRICES } from '@/constants/support'
import type { TierLineProps } from './types'

/**
 * A tier as the menu lists it: its name, dotted across to its price, and
 * what the menu says of it, with anything set `aside`. The spaces between
 * its parts are for screen readers; the layout ignores them.
 */
export function TierLine({ tier, interval, aside }: Readonly<TierLineProps>) {
  return (
    <span className='flex min-w-0 flex-1 flex-col gap-0.5'>
      <span className='flex items-end gap-2'>
        <span className={DISH}>{SUPPORT_PRICES[tier].name}</span>{' '}
        <span aria-hidden='true' className={LEADER} />
        <span className={PRICE}>
          <strong className={AMOUNT}>{tierPrice(tier, interval)}</strong>{' '}
          {perLabel(interval)}
        </span>
      </span>{' '}
      <span className='flex items-center justify-between gap-2'>
        <span className={NOTE}>{TIER_NOTES[tier]}</span>
        {aside}
      </span>
    </span>
  )
}
