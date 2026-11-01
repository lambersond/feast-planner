import { PART_HEADING } from './constants'
import { groupBySection } from './group-by-section'
import { GroupHeading } from './group-heading'
import type { IngredientsRecipe } from './types'

export function Ingredients({
  recipe,
}: Readonly<{ recipe: IngredientsRecipe }>) {
  const groups = groupBySection(recipe.ingredients)

  return (
    <section
      aria-labelledby='ingredients-heading'
      className='flex flex-col gap-3 md:rounded-3xl md:bg-card md:p-7'
    >
      <h2 id='ingredients-heading' className={PART_HEADING}>
        Ingredients
      </h2>
      {recipe.ingredients.length === 0 && (
        <p className='text-text-secondary italic'>No ingredients yet.</p>
      )}
      {groups.map(({ section, items }, index) => (
        <div key={`${section}-${index}`} className='flex flex-col gap-1'>
          {section && <GroupHeading>{section}</GroupHeading>}
          <ul className='flex flex-col divide-y divide-border-light'>
            {items.map((ingredient, item) => (
              // The amounts line up in a column of their own
              <li
                key={item}
                className='flex gap-3 py-3 text-[1.0625rem] md:py-2.75 md:text-base'
              >
                <span className='w-18 shrink-0 font-bold text-text-primary md:w-19'>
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
    </section>
  )
}
