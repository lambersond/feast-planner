import clsx from 'clsx'
import { RecipeCard } from '../recipe-card'
import { RecipeRow } from '../recipe-row'
import { RecipePick } from './recipe-pick'
import { useMediaQuery } from '@/hooks/use-media-query'
import type { RecipeListProps } from './types'
import type { RecipeSummary } from '@/schemas/types'

// Rows from the sm breakpoint down, where cards would be too big
const CARDS = '(min-width: 40rem)'

// How many at the top of the page load their photos straight away
const EAGER_CARDS = 4
const EAGER_ROWS = 6

/**
 * The recipes shown: cards on larger screens, rows on phones. While they're
 * being selected, each has a checkbox where its menu was.
 */
export function RecipeList({
  recipes,
  planned,
  selection,
}: Readonly<RecipeListProps>) {
  const cards = useMediaQuery(CARDS)
  const selecting = selection !== undefined

  // Its checkbox, or what says it can't be picked, with the box at `box`
  const pick = (recipe: RecipeSummary, box: string) =>
    selection && (
      <RecipePick
        recipe={recipe}
        checked={selection.picked.has(recipe.id)}
        onToggle={() => selection.onToggle(recipe.id)}
        boxClassName={box}
      />
    )

  if (cards) {
    return (
      <ul className='grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-5'>
        {recipes.map((recipe, index) => (
          <li key={recipe.id} className='relative flex'>
            <RecipeCard
              recipe={recipe}
              status={planned.get(recipe.id)}
              readonly={selecting}
              eager={index < EAGER_CARDS}
            />
            {pick(recipe, 'top-2 right-2 bg-scrim/55 backdrop-blur-sm')}
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ul className='divide-y divide-border-light'>
      {recipes.map((recipe, index) => (
        // Room for the checkbox at the end, where the menu was
        <li key={recipe.id} className={clsx('relative', selecting && 'pr-11')}>
          <RecipeRow
            recipe={recipe}
            status={planned.get(recipe.id)}
            readonly={selecting}
            eager={index < EAGER_ROWS}
          />
          {pick(recipe, 'top-1/2 right-0 -translate-y-1/2')}
        </li>
      ))}
    </ul>
  )
}
