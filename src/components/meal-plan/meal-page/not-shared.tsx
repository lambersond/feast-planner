import type { NotSharedProps } from './types'

/**
 * A dish on its meal's page whose recipe the person can't open, as when
 * whoever it came from left the household with it: its title, and why
 * there's nothing more.
 */
export function NotShared({ title, action, after }: Readonly<NotSharedProps>) {
  return (
    <article className='flex flex-col gap-8 pt-4 md:gap-14 md:pt-8'>
      <header className='flex flex-col gap-3'>
        <h2 className='font-display text-[2rem] leading-tight text-balance md:text-5xl'>
          {title}
        </h2>
        <p className='text-text-secondary'>
          This recipe isn’t shared with you.
        </p>
        {action}
      </header>
      {after}
    </article>
  )
}
