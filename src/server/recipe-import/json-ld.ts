import { normalizeTags, parseCalories, parseServings } from './fields'
import { absoluteHttpUrl, cleanText, splitLines, toList } from './text'
import { isMethodHeading } from '@/utils/cooking-methods'
import { parseDuration } from '@/utils/parse-duration'
import { groupIngredients, splitNumberedMethod } from '@/utils/recipe-lines'
import type { ExtractedRecipe, ExtractedStep } from './types'
import type { CheerioAPI } from 'cheerio'

type JsonObject = Record<string, unknown>
type Resolve = (value: unknown) => unknown

const MAX_DEPTH = 10

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Matches `Recipe`, `schema:Recipe` and `https://schema.org/Recipe`. */
function hasType(node: unknown, type: string) {
  if (!isObject(node)) return false
  return toList(node['@type']).some(
    value =>
      typeof value === 'string' &&
      value.replace(/^.*[/:#]/, '').toLowerCase() === type.toLowerCase(),
  )
}

/**
 * Sites embed JSON-LD inside HTML comments or CDATA, and some emit raw line
 * breaks inside strings, which `JSON.parse` rejects.
 */
function parseJsonLd(raw: string): unknown {
  const text = raw
    .trim()
    .replace(/^<!--/, '')
    .replace(/-->$/, '')
    .replace(/^\/\*\s*<!\[CDATA\[\s*\*\//, '')
    .replace(/\/\*\s*]]>\s*\*\/$/, '')
    .trim()

  for (const candidate of [text, text.replaceAll(/[\n\r\t]+/g, ' ')]) {
    try {
      return JSON.parse(candidate)
    } catch {
      // try the next candidate
    }
  }
  return undefined
}

function readBlocks($: CheerioAPI): unknown[] {
  return $('script')
    .filter((_, element) =>
      ($(element).attr('type') ?? '').toLowerCase().includes('ld+json'),
    )
    .map((_, element) => parseJsonLd($(element).text()))
    .toArray()
}

function ingredientCount(node: JsonObject) {
  return toList(node.recipeIngredient ?? node.ingredients).length
}

/**
 * Finds the Recipe node anywhere in the page's JSON-LD (top level, `@graph`
 * arrays or nested under `mainEntity`) and indexes every node with an `@id`,
 * so references like `"image": { "@id": "#primaryimage" }` can be resolved.
 */
function findRecipe(blocks: unknown[]) {
  const nodesById = new Map<string, JsonObject>()
  const recipes: JsonObject[] = []
  const seen = new Set<unknown>()

  const visit = (value: unknown, depth: number) => {
    if (depth > MAX_DEPTH || typeof value !== 'object' || value === null) return
    if (seen.has(value)) return
    seen.add(value)

    if (Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1)
      return
    }

    const node = value as JsonObject
    if (typeof node['@id'] === 'string' && Object.keys(node).length > 1) {
      nodesById.set(node['@id'], node)
    }
    if (hasType(node, 'Recipe')) recipes.push(node)
    for (const child of Object.values(node)) visit(child, depth + 1)
  }

  for (const block of blocks) visit(block, 0)

  const recipe = recipes.toSorted(
    (a, b) => ingredientCount(b) - ingredientCount(a),
  )[0]

  const resolve: Resolve = value => {
    if (!isObject(value) || typeof value['@id'] !== 'string') return value
    return Object.keys(value).length === 1
      ? (nodesById.get(value['@id']) ?? value)
      : value
  }

  return recipe ? { recipe, resolve } : undefined
}

function imageOf(value: unknown, resolve: Resolve, base: URL): string {
  for (const item of toList(resolve(value))) {
    const image = resolve(item)
    const url = isObject(image) ? (image.url ?? image.contentUrl) : image
    const href = absoluteHttpUrl(Array.isArray(url) ? url[0] : url, base)
    if (href) return href
  }
  return ''
}

function nameOf(value: unknown, resolve: Resolve): string {
  for (const item of toList(resolve(value))) {
    const node = resolve(item)
    const name = cleanText(isObject(node) ? node.name : node)
    if (name) return name
  }
  return ''
}

// Calories are in the recipe's nutrition, a NutritionInformation item
function caloriesOf(value: unknown, resolve: Resolve) {
  for (const item of toList(resolve(value))) {
    const node = resolve(item)
    const calories = isObject(node) ? parseCalories(node.calories) : undefined
    if (calories !== undefined) return calories
  }
}

function stepsOf(
  value: unknown,
  resolve: Resolve,
  section?: string,
  depth = 0,
): ExtractedStep[] {
  if (depth > MAX_DEPTH) return []

  if (typeof value === 'string') {
    return splitLines(value).map(text => ({ text, section }))
  }

  if (Array.isArray(value)) {
    return value.flatMap(item => stepsOf(item, resolve, section, depth + 1))
  }

  const node = resolve(value)
  if (!isObject(node) || hasType(node, 'HowToTip')) return []

  // A section within a way to cook, as "Sauce" within "Instant Pot", is
  // part of that way, so its steps stay in the way's section
  if (hasType(node, 'HowToSection')) {
    const name = cleanText(node.name).replace(/:$/, '')
    const inMethod = section !== undefined && isMethodHeading(section)
    return stepsOf(
      node.itemListElement,
      resolve,
      inMethod ? section : name || section,
      depth + 1,
    )
  }

  if (node.itemListElement) {
    return stepsOf(node.itemListElement, resolve, section, depth + 1)
  }

  const text = [node.text, node.description, node.name].find(
    candidate => typeof candidate === 'string' && candidate.trim(),
  )
  return typeof text === 'string'
    ? splitLines(text).map(line => ({ text: line, section }))
    : []
}

export function recipeFromJsonLd(
  $: CheerioAPI,
  pageUrl: URL,
): Partial<ExtractedRecipe> | undefined {
  const found = findRecipe(readBlocks($))
  if (!found) return undefined

  const { recipe, resolve } = found

  return {
    title: cleanText(recipe.name) || cleanText(recipe.headline),
    description: cleanText(recipe.description),
    imageUrl:
      imageOf(recipe.image, resolve, pageUrl) ||
      imageOf(recipe.thumbnailUrl, resolve, pageUrl),
    sourceName: nameOf(recipe.publisher, resolve),
    canonicalUrl: absoluteHttpUrl(recipe.url, pageUrl),
    prepTime: parseDuration(recipe.prepTime),
    cookTime: parseDuration(recipe.cookTime),
    totalTime: parseDuration(recipe.totalTime),
    servings: parseServings(recipe.recipeYield ?? recipe.yield),
    calories: caloriesOf(recipe.nutrition, resolve),
    tags: normalizeTags(
      recipe.recipeCategory,
      recipe.recipeCuisine,
      recipe.keywords,
    ),
    ingredients: groupIngredients(
      toList(recipe.recipeIngredient ?? recipe.ingredients)
        .map(line => cleanText(line))
        .filter(Boolean),
    ),
    steps: splitNumberedMethod(stepsOf(recipe.recipeInstructions, resolve)),
  }
}
