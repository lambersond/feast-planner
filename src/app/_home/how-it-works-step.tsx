import clsx from 'clsx'
import type { HowItWorksStepProps } from './types'

export function HowItWorksStep({ step, index }: HowItWorksStepProps) {
  // The picture swaps sides each step on wider screens; on phones, the
  // words always come first
  const flipped = index % 2 === 1

  return (
    <li
      className={clsx(
        'flex items-center gap-x-16 gap-y-8',
        flipped ? 'flex-wrap-reverse' : 'flex-wrap',
      )}
    >
      <div
        className={clsx(
          'flex min-w-0 flex-[1_1_22rem] gap-6',
          flipped && 'order-last',
        )}
      >
        <span
          aria-hidden
          className='font-display text-6xl leading-[0.9] text-primary'
        >
          {index + 1}
        </span>
        <div className='flex flex-col gap-3'>
          <h3 className='font-display text-3xl leading-tight'>{step.title}</h3>
          <p className='max-w-[36em] text-lg text-text-primary/90'>
            {step.text}
          </p>
          {step.more && (
            <p className='max-w-[36em] text-text-secondary'>{step.more}</p>
          )}
        </div>
      </div>
      {step.mockup}
    </li>
  )
}
