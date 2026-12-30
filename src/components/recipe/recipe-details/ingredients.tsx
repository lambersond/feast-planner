import { useId } from 'react'
import { PART_HEADING } from './constants'
import { groupBySection } from './group-by-section'
import { GroupHeading } from './group-heading'
import { orPhrase, yourSwapLine } from './utils'
import { formatAmount } from '@/utils/format-amount'
import type { IngredientsProps } from './types'

/**
 * A recipe's ingredients, by section, each with the swaps it offers and
 * those the person's kitchen keeps (`yours`), with what else goes with
 * them last (`children`).
 */
export function Ingredients({
  recipe,
  level = 2,
  yours = [],
  children,
}: Readonly<IngredientsProps>) {
  // Amounts as they're shown, such as "½ cup" for "0.5 cup", the swaps
  // each line offers, such as "or ground turkey", and the kitchen's own,
  // such as "Your swap: Ground chicken", by the line's place
  const groups = groupBySection(
    recipe.ingredients.map((ingredient, place) => ({
      ...ingredient,
      quantity: formatAmount(ingredient.quantity),
      or: orPhrase(ingredient.swaps),
      yours: (yours[place] ?? []).map(swap => yourSwapLine(swap)),
    })),
  )
  // The page and its printout each have them, so each names its own
  const heading = useId()
  const Heading = level === 2 ? 'h2' : 'h3'

  return (
    <section
      aria-labelledby={heading}
      className='flex flex-col gap-3 md:rounded-3xl md:bg-card md:p-7'
    >
      <Heading id={heading} className={PART_HEADING}>
        Ingredients
      </Heading>
      {recipe.ingredients.length === 0 && (
        <p className='text-text-secondary italic'>No ingredients yet.</p>
      )}
      {/* One amount column for every section, as wide as the widest amount,
          which wraps only past 9rem, so the names line up down the list */}
      <div className='grid grid-cols-[fit-content(9rem)_minmax(0,1fr)] gap-x-3 gap-y-3'>
        {groups.map(({ section, items }, index) => (
          <div
            key={`${section}-${index}`}
            className='col-span-2 grid grid-cols-subgrid gap-y-1'
          >
            {section && (
              <div className='col-span-2'>
                <GroupHeading level={level}>{section}</GroupHeading>
              </div>
            )}
            <ul className='col-span-2 grid grid-cols-subgrid divide-y divide-border-light'>
              {items.map((ingredient, item) => (
                <li
                  key={item}
                  className='col-span-2 grid grid-cols-subgrid py-3 text-[1.0625rem] md:py-2.75 md:text-base'
                >
                  <span className='font-bold text-text-primary'>
                    {ingredient.quantity}
                  </span>
                  {/* The swaps in the name's part, on their own quieter line,
                      so each line keeps its two parts. The space, unseen at
                      the line's start, keeps the name apart when copied */}
                  <span className='min-w-0 text-text-primary/90'>
                    {ingredient.name}
                    {ingredient.or && (
                      <span className='block text-[0.9375rem] text-text-secondary md:text-sm'>
                        {' '}
                        {ingredient.or}
                      </span>
                    )}
                    {ingredient.yours.map(line => (
                      <span
                        key={line}
                        className='block text-[0.9375rem] text-text-primary md:text-sm'
                      >
                        {' '}
                        {line}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {children}
    </section>
  )
}
