import { useId } from 'react'
import { SignInToSupport } from './sign-in-to-support'
import { MENU_BUTTON } from './styles'
import { TierLine } from './tier-line'
import { supportLabel } from './utils'
import { Button } from '@/components/common'
import { SUPPORT_TIERS } from '@/constants/support'
import type { TierChoicesProps } from './types'

/**
 * The tiers to choose from, and the button to pay for the one chosen at
 * Stripe, or to sign in first. While Stripe opens, the button says it's
 * waiting, and nothing else can be chosen.
 */
export function TierChoices({
  interval,
  tier,
  signedIn,
  busy,
  loading,
  onTierChange,
  onChoose,
}: Readonly<TierChoicesProps>) {
  const name = useId()

  return (
    <>
      <fieldset className='flex flex-col gap-1.5'>
        <legend className='sr-only'>Tier</legend>
        {SUPPORT_TIERS.map(value => (
          <label
            key={value}
            className='flex min-h-16 cursor-pointer items-start gap-3 rounded-xl border border-transparent p-3 transition-colors not-has-checked:has-enabled:hover:bg-hover has-checked:border-primary has-checked:bg-tertiary has-disabled:cursor-default sm:gap-3.5 sm:px-4 sm:py-3.5'
          >
            <input
              type='radio'
              name={name}
              value={value}
              checked={tier === value}
              disabled={busy}
              onChange={() => onTierChange(value)}
              className='mt-0.75 size-5 shrink-0 appearance-none rounded-full border-2 border-text-tertiary checked:border-primary checked:bg-primary checked:shadow-[inset_0_0_0_3px_var(--color-tertiary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:mt-1'
            />
            <TierLine tier={value} interval={interval} />
          </label>
        ))}
      </fieldset>
      <div className='flex flex-col gap-2.5'>
        {signedIn ? (
          <Button
            variant='primary'
            size='lg'
            className={MENU_BUTTON}
            loading={loading}
            disabled={busy}
            onClick={onChoose}
          >
            {supportLabel(tier, interval)}
          </Button>
        ) : (
          <>
            <SignInToSupport
              variant='primary'
              size='lg'
              className={MENU_BUTTON}
            >
              Sign in to support
            </SignInToSupport>
            <p className='text-center text-sm text-balance text-text-secondary'>
              Your support is tied to your Feast Planner account, so you can
              manage it later.
            </p>
          </>
        )}
      </div>
    </>
  )
}
