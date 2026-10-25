// A dish without its recipe, as one cooked with a recipe now out of sight,
// doesn't say
type WithCalories = { recipe?: { calories?: number } }

/**
 * The calories in some dishes, one serving of each, such as "1,850 cal", or
 * "1,200+ cal" when some of them don't say. Undefined when none of them do.
 */
export function caloriesLabel(dishes: WithCalories[]) {
  const calories = dishes.map(dish => dish.recipe?.calories ?? 0)
  const total = calories.reduce((sum, each) => sum + each, 0)
  if (total === 0) return
  const known = calories.every(each => each > 0)
  return `${total.toLocaleString('en-US')}${known ? '' : '+'} cal`
}
