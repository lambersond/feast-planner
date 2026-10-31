import { normalizeTags, parseCalories, parseServings } from './fields'
import { absoluteHttpUrl, cleanText, splitLines } from './text'
import { parseDuration } from '@/utils/parse-duration'
import { groupIngredients, splitNumberedMethod } from '@/utils/recipe-lines'
import type { ExtractedRecipe, ExtractedStep } from './types'
import type { CheerioAPI } from 'cheerio'

type Selection = ReturnType<CheerioAPI>

/**
 * Reads a schema.org Recipe marked up with microdata (`itemprop`
 * attributes), which older recipe sites use instead of JSON-LD.
 */
export function recipeFromMicrodata(
  $: CheerioAPI,
  pageUrl: URL,
): Partial<ExtractedRecipe> | undefined {
  const scope = $('[itemscope][itemtype]')
    .filter((_, element) =>
      ($(element).attr('itemtype') ?? '')
        .split(/\s+/)
        .some(type => /schema\.org\/Recipe$/i.test(type)),
    )
    .first()

  if (scope.length === 0) return undefined

  // Elements with any of the given properties, in document order. Only
  // properties of the recipe itself count, not of nested items such as the
  // author's Person or a review. Older pages use the data-vocabulary names
  // (`ingredient`, `instructions`, ...), so callers pass both.
  const props = (...names: string[]): Selection =>
    scope.find('[itemprop]').filter((_, element) => {
      const props = ($(element).attr('itemprop') ?? '').split(/\s+/)
      return (
        props.some(prop => names.includes(prop)) &&
        $(element).parent().closest('[itemscope]').get(0) === scope.get(0)
      )
    })

  const valueOf = (element: Selection): string => {
    const tag = element.prop('tagName')?.toLowerCase()
    const attribute =
      element.attr('content') ??
      (tag === 'img' || tag === 'source' ? element.attr('src') : undefined) ??
      (tag === 'a' || tag === 'link' ? element.attr('href') : undefined) ??
      (tag === 'time' ? element.attr('datetime') : undefined) ??
      (tag === 'meta' ? '' : undefined)
    return attribute ?? element.text()
  }

  // Calories are a property of the recipe's nutrition, a nested item, or of
  // the recipe itself on older pages
  const caloriesOf = () => {
    const calories = props('nutrition')
      .first()
      .find('[itemprop~="calories"]')
      .first()
    return parseCalories(
      calories.length > 0 ? valueOf(calories) : first('calories'),
    )
  }

  const first = (...names: string[]) => {
    const element = props(...names).first()
    return element.length > 0 ? valueOf(element) : ''
  }

  const all = (...names: string[]) =>
    props(...names)
      .map((_, element) => valueOf($(element)))
      .toArray()

  const steps: ExtractedStep[] = [
    ...props('recipeInstructions', 'instructions'),
  ]
    .flatMap(element => {
      const node = $(element)
      const nestedText = node.find('[itemprop="text"]')
      if (nestedText.length > 0) {
        return nestedText.map((_, text) => cleanText($(text).text())).toArray()
      }
      const items = node.find('li')
      if (items.length > 0) {
        return items.map((_, item) => cleanText($(item).text())).toArray()
      }
      return splitLines(node.html() ?? '')
    })
    .filter(Boolean)
    .map(text => ({ text }))

  return {
    title: cleanText(first('name')),
    description: cleanText(first('description', 'summary')),
    imageUrl: absoluteHttpUrl(first('image', 'photo'), pageUrl),
    prepTime: parseDuration(first('prepTime')),
    cookTime: parseDuration(first('cookTime')),
    totalTime: parseDuration(first('totalTime')),
    servings: parseServings(first('recipeYield', 'yield')),
    calories: caloriesOf(),
    tags: normalizeTags(
      all('recipeCategory', 'recipeType'),
      all('recipeCuisine'),
      all('keywords'),
    ),
    ingredients: groupIngredients(
      all('recipeIngredient', 'ingredients', 'ingredient')
        .map(line => cleanText(line))
        .filter(Boolean),
    ),
    steps: splitNumberedMethod(steps),
  }
}
