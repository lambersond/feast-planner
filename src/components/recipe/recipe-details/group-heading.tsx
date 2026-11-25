import type { InPart } from './types'

/** A heading over a group of ingredients or steps, like "For the sauce". */
export function GroupHeading({
  level = 2,
  children,
}: Readonly<InPart & { children: string }>) {
  // One under the part it's in
  const Heading = level === 2 ? 'h3' : 'h4'

  return (
    <Heading className='text-sm font-semibold text-text-secondary'>
      {children}
    </Heading>
  )
}
