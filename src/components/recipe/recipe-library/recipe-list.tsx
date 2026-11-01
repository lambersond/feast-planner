import { RecipeCard } from '../recipe-card'
import { RecipeRow } from '../recipe-row'
import { useMediaQuery } from '@/hooks/use-media-query'
import type { RecipeListProps } from './types'

// Rows from the sm breakpoint down, where cards would be too big
const CARDS = '(min-width: 40rem)'

// How many at the top of the page load their photos straight away
const EAGER_CARDS = 4
const EAGER_ROWS = 6

/** The recipes shown: cards on larger screens, rows on phones. */
export function RecipeList({ recipes, planned }: Readonly<RecipeListProps>) {
  const cards = useMediaQuery(CARDS)

  if (cards) {
    return (
      <ul className='grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-5'>
        {recipes.map((recipe, index) => (
          <li key={recipe.id} className='flex'>
            <RecipeCard
              recipe={recipe}
              status={planned.get(recipe.id)}
              eager={index < EAGER_CARDS}
            />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ul className='divide-y divide-border-light'>
      {recipes.map((recipe, index) => (
        <li key={recipe.id}>
          <RecipeRow
            recipe={recipe}
            status={planned.get(recipe.id)}
            eager={index < EAGER_ROWS}
          />
        </li>
      ))}
    </ul>
  )
}
