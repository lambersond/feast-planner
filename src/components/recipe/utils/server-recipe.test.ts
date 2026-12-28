import { importedFromServer } from './server-recipe'
import {
  NO_INGREDIENTS_IN_PHOTO,
  NO_INGREDIENTS_ON_PAGE,
  NO_STEPS_IN_PHOTO,
  NO_STEPS_ON_PAGE,
  SPLIT_WARNING,
} from '@/constants'
import type { RecipePart } from './types'
import type { RecipeInput } from '@/schemas/recipe-schema'

const recipe = { title: 'Soup' } as RecipeInput

describe('components/recipe/utils/server-recipe', () => {
  it.each<[string, RecipePart]>([
    [NO_INGREDIENTS_ON_PAGE, 'ingredients'],
    [NO_INGREDIENTS_IN_PHOTO, 'ingredients'],
    [NO_STEPS_ON_PAGE, 'steps'],
    [NO_STEPS_IN_PHOTO, 'steps'],
    [SPLIT_WARNING, 'steps'],
    // As drafts saved before the warnings had curly apostrophes keep them
    [
      "We couldn't find the ingredients on this page. Add them below.",
      'ingredients',
    ],
    [
      "We couldn't find the ingredients in the photo. Add them below.",
      'ingredients',
    ],
    ["We couldn't find the steps on this page. Add them below.", 'steps'],
    ["We couldn't find the steps in the photo. Add them below.", 'steps'],
    [
      "Open the recipe's own page and save it from there, with the Feast Planner extension or the Save to Feast Planner bookmark.",
      'details',
    ],
  ])('puts %p on the %s, in its own words', (text, part) => {
    expect(
      importedFromServer({ recipe, warnings: [text], found: true }).warnings,
    ).toEqual([{ part, text }])
  })

  it('keeps the recipe, whether it was found and the warnings’ order', () => {
    expect(
      importedFromServer({
        recipe,
        warnings: [SPLIT_WARNING, 'Read by AI.'],
        found: false,
      }),
    ).toEqual({
      recipe,
      warnings: [
        { part: 'steps', text: SPLIT_WARNING },
        { part: 'details', text: 'Read by AI.' },
      ],
      found: false,
    })
  })
})
