/** A heading over a group of ingredients or steps, like "For the sauce". */
export function GroupHeading({ children }: Readonly<{ children: string }>) {
  return (
    <h3 className='text-sm font-semibold text-text-secondary'>{children}</h3>
  )
}
