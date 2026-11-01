import { caloriesLabel } from './calories'

const dish = (calories?: number) => ({ recipe: { calories } })

describe('components/meal-plan/utils/calories', () => {
  it('adds up a serving of each dish', () => {
    expect(caloriesLabel([dish(650), dish(1200)])).toBe('1,850 cal')
  })

  it('says when some dishes don’t say', () => {
    expect(caloriesLabel([dish(650), dish(0), dish()])).toBe('650+ cal')
  })

  it('says nothing when no dish says', () => {
    expect(caloriesLabel([dish(0), dish()])).toBeUndefined()
    expect(caloriesLabel([])).toBeUndefined()
  })
})
