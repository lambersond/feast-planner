import { MainDishControl } from './main-dish-control'
import { NextDish } from './next-dish'
import { NotShared } from './not-shared'
import {
  PrintableRecipe,
  RecipeArticle,
} from '@/components/recipe/recipe-details'
import { isMaker } from '@/components/recipe/utils/recipe-access'
import type { ChosenDishProps } from './types'

/**
 * The dish shown on its meal's page: its recipe, as its own page has it,
 * with the swaps the person's kitchen keeps for it, under the meal's
 * heading, with, of several, whether it's the main dish and a way on to
 * the next; or its title alone when the person can't open its recipe.
 */
export function ChosenDish({
  dish,
  several,
  main,
  next,
  making,
  onMakeMain,
  onNext,
}: Readonly<ChosenDishProps>) {
  const { recipe } = dish
  const action = several && (
    <MainDishControl
      main={main}
      canMake={!dish.cookedOn && recipe !== undefined}
      making={making}
      onMakeMain={onMakeMain}
    />
  )
  const after = next && <NextDish {...next} onChoose={onNext} />

  if (!recipe)
    return <NotShared title={dish.title} action={action} after={after} />

  return (
    <PrintableRecipe recipe={recipe} yours={dish.yourSwaps?.byLine}>
      <RecipeArticle
        recipe={recipe}
        isAuthor={isMaker(recipe)}
        yourSwaps={dish.yourSwaps}
        titleLevel={2}
        action={action}
        after={after}
      />
    </PrintableRecipe>
  )
}
