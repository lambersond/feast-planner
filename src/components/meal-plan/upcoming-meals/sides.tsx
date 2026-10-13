import { Fragment } from 'react'
import Link from 'next/link'
import type { UpcomingMeal } from '@/hooks/use-planned-meals'

// What goes before each side, such as ", " or " and "
function joiner(index: number, count: number) {
  if (index === 0) return ''
  if (index < count - 1) return ', '
  return count > 2 ? ', and ' : ' and '
}

type SidesProps = {
  /** The meal's other dishes, after its main one. */
  sides: UpcomingMeal[]
  className?: string
}

/** A meal's other dishes, such as "with Lemon Rice and Salad", each linked. */
export function Sides({ sides, className }: Readonly<SidesProps>) {
  if (sides.length === 0) return

  return (
    <p className={className}>
      with{' '}
      {sides.map((side, index) => (
        <Fragment key={side.id}>
          {joiner(index, sides.length)}
          <Link
            href={`/recipes/${side.recipe.id}`}
            className='font-display text-text-primary hover:underline'
          >
            {side.recipe.title}
          </Link>
        </Fragment>
      ))}
    </p>
  )
}
