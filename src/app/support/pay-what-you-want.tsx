import { useId } from 'react'
import { SignInToSupport } from './sign-in-to-support'
import { AMOUNT, DISH, LEADER, NOTE, PRICE } from './styles'
import { Alert, Button } from '@/components/common'
import { PAY_WHAT_YOU_WANT } from '@/constants/support'
import type { PayWhatYouWantProps } from './types'

const { minimum, maximum } = PAY_WHAT_YOU_WANT

// Across a phone, and as wide as it says on a computer
const BUTTON = 'w-full sm:w-auto sm:self-start'

/**
 * Off the menu: paying what the person wants, once, of an amount they
 * choose at Stripe, or signing in first. Anyone can, supporters too.
 */
export function PayWhatYouWant({
  viewer,
  opening,
  error,
  onChoose,
}: Readonly<PayWhatYouWantProps>) {
  const headingId = useId()

  const action = () => {
    // Which button it is waits on whether they're signed in
    if (viewer === 'loading') return
    if (viewer === 'signed-out') {
      return (
        <SignInToSupport variant='secondary' size='lg' className={BUTTON}>
          Sign in to pay what you want
        </SignInToSupport>
      )
    }
    return (
      <Button
        variant='secondary'
        size='lg'
        className={BUTTON}
        loading={opening === 'once'}
        disabled={opening !== undefined}
        onClick={onChoose}
      >
        Choose an amount
      </Button>
    )
  }

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-3.5'>
      <div className='flex items-center gap-3'>
        <span aria-hidden='true' className='h-px flex-1 bg-border-light' />
        <h2
          id={headingId}
          className='font-display text-[1.375rem] leading-tight sm:text-2xl'
        >
          Off the menu
        </h2>
        <span aria-hidden='true' className='h-px flex-1 bg-border-light' />
      </div>
      <div className='flex flex-col gap-3.5 rounded-2xl border border-dashed border-border-dark p-4 sm:px-6 sm:py-5'>
        <div className='flex flex-col gap-0.5'>
          <p className='flex items-end gap-2'>
            <span className={DISH}>Pay what you want</span>{' '}
            <span aria-hidden='true' className={LEADER} />
            <span className={PRICE}>
              <strong className={AMOUNT}>${minimum}</strong> to{' '}
              <strong className={AMOUNT}>${maximum}</strong>
            </span>
          </p>
          <p className={NOTE}>Once, any amount. You choose it at Stripe.</p>
        </div>
        {action()}
        {error && <Alert tone='error'>{error}</Alert>}
      </div>
    </section>
  )
}
