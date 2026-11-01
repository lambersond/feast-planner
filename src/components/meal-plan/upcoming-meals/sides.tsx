import { Fragment } from 'react'
import Link from 'next/link'
import { joiner } from './utils'
import type { SidesProps } from './types'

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
