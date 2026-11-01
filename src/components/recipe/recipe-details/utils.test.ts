import { factsOf } from './utils'
import type { RecipeDetail } from '@/schemas/types'

const RECIPE: RecipeDetail = {
  id: 7,
  authorId: 1,
  title: 'Cornbread',
  description: '',
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  prepTime: 0,
  cookTime: 0,
  totalTime: 0,
  servings: 0,
  calories: 0,
  tags: [],
  ingredients: [],
  steps: [],
  public: false,
}

describe('components/recipe/recipe-details/utils', () => {
  describe('factsOf', () => {
    it('leaves out every fact a recipe doesn’t give', () => {
      expect(factsOf(RECIPE)).toEqual([])
    })

    it('gives only the facts it has, with a total from prep and cook', () => {
      expect(factsOf({ ...RECIPE, prepTime: 15, cookTime: 75 })).toEqual([
        ['Prep', '15 min'],
        ['Cook', '1 hr 15 min'],
        ['Total', '1 hr 30 min'],
      ])
    })
  })
})
