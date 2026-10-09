import type { ReactNode } from 'react'

/** A group heading inside a list, like "For the sauce". */
export function SectionHeading({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <p className='mt-2 text-xs font-semibold tracking-wide text-slate-400 uppercase'>
      {children}
    </p>
  )
}
