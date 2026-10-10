import type { ReactNode } from 'react'

/** A group heading inside a list, like "For the sauce". */
export function SectionHeading({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <p className='mt-2 text-[10px] font-semibold tracking-widest text-text-secondary uppercase'>
      {children}
    </p>
  )
}
