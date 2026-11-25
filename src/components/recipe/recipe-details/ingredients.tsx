import { useId } from 'react'
import { PART_HEADING } from './constants'
import { groupBySection } from './group-by-section'
import { GroupHeading } from './group-heading'
import { formatAmount } from '@/utils/format-amount'
import type { InPart, IngredientsRecipe } from './types'

export function Ingredients({
  recipe,
  level = 2,
}: Readonly<InPart & { recipe: IngredientsRecipe }>) {
  // Amounts as they're shown, such as "½ cup" for "0.5 cup"
  const groups = groupBySection(
    recipe.ingredients.map(ingredient => ({
      ...ingredient,
      quantity: formatAmount(ingredient.quantity),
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
                  <span className='min-w-0 text-text-primary/90'>
                    {ingredient.name}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
