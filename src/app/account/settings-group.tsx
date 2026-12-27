import { useId } from 'react'
import type { SettingsGroupProps } from './types'

/** A group of setting rows, as one card, under its name. */
export function SettingsGroup({
  name,
  children,
}: Readonly<SettingsGroupProps>) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-1.5'>
      <h2
        id={headingId}
        className='px-4 text-xs font-bold tracking-wider text-text-tertiary uppercase'
      >
        {name}
      </h2>
      <ul className='overflow-hidden rounded-2xl bg-card shadow-card'>
        {children}
      </ul>
    </section>
  )
}
