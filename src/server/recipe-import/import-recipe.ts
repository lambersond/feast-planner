import 'server-only'
import { extractRecipe } from './extract-recipe'
import {
  type FetchPage,
  fetchPage as defaultFetchPage,
  PageFetchError,
  type PageFetchErrorCode,
} from './fetch-page'
import { findPinSourceUrl, isPinterestUrl } from './pinterest'
import { truncate } from './text'
import { urlKey } from './url-key'
import { RECIPE_LIMITS as LIMITS } from '@/constants'
import { parseIngredient } from '@/utils/parse-ingredient'
import type { AiRecipe } from './ai-reader'
import type { CachedImport, ReadMethod } from './import-cache'
import type { ExtractedRecipe, RecipeSource } from './types'
import type { RecipeInput } from '@/schemas/recipe-schema'

/** Why AI read no recipe, as from a photo. */
export type ReadErrorCode =
  'NOT_A_RECIPE' | 'AI_UNAVAILABLE' | 'AI_LIMIT' | 'AI_FAILED'

export type ImportResult =
  | {
      ok: true
      recipe: RecipeInput
      warnings: string[]
      /** False when neither markup nor AI found the recipe, only a title and image. */
      found: boolean
    }
  | { ok: false; error: PageFetchErrorCode | ReadErrorCode; message: string }

/** Recipes read from pages before, for anyone who imports them again. */
export type ImportCache = {
  lookup: (urls: string[]) => Promise<CachedImport | undefined>
  /** Adds links that also lead to a page already kept. */
  addUrls: (found: CachedImport, urls: string[]) => Promise<void>
  save: (entry: {
    urls: string[]
    recipe: RecipeInput
    method: ReadMethod
  }) => Promise<void>
}

/** What came of asking AI to read a page. A warning says why it didn't. */
export type AiRead = { recipe: AiRecipe } | { warning?: string }

export type ReadWithAi = (html: string, pageUrl: URL) => Promise<AiRead>

export type ImportOptions = {
  fetchPage?: FetchPage
  cache?: ImportCache
  /** Reads the recipe with AI when the page's markup doesn't have it all. */
  readWithAi?: ReadWithAi
}

const AI_WARNING =
  'This recipe was read from the page by AI. Check the ingredients and steps before you save it.'

function siteOf(url: string | URL) {
  return new URL(url).hostname.replace(/^www\./, '')
}

function fitsUrl(url: string) {
  return url.length <= LIMITS.url ? url : ''
}

function sectionOf(section?: string) {
  return section ? truncate(section, LIMITS.section) : undefined
}

// More than a serving could have is most likely the whole recipe's
function servingCalories(calories = 0) {
  return calories <= LIMITS.calories ? calories : 0
}

/** Shapes extracted data into a draft that fits the recipe schema's limits. */
function toDraft(recipe: ExtractedRecipe): RecipeInput {
  return {
    title: truncate(recipe.title, LIMITS.title),
    description: truncate(recipe.description, LIMITS.description),
    sourceUrl: fitsUrl(recipe.canonicalUrl),
    sourceName: truncate(recipe.sourceName, LIMITS.sourceName),
    imageUrl: fitsUrl(recipe.imageUrl),
    prepTime: recipe.prepTime ?? 0,
    cookTime: recipe.cookTime ?? 0,
    totalTime: recipe.totalTime ?? 0,
    servings: recipe.servings ?? 0,
    calories: servingCalories(recipe.calories),
    tags: recipe.tags.slice(0, LIMITS.tags),
    ingredients: recipe.ingredients
      .slice(0, LIMITS.ingredients)
      .map(({ text, section }) => {
        const { quantity, name } = parseIngredient(text)
        return {
          quantity: truncate(quantity, LIMITS.quantity),
          name: truncate(name, LIMITS.ingredientName),
          section: sectionOf(section),
        }
      }),
    steps: recipe.steps.slice(0, LIMITS.steps).map(({ text, section }) => ({
      text: truncate(text, LIMITS.step),
      section: sectionOf(section),
    })),
    public: false,
  }
}

const PHOTO_WARNING =
  'This recipe was read from your photo by AI. Check the ingredients and steps before you save it.'

/**
 * The draft for a recipe AI read from photos, which have no link, site or
 * picture to keep.
 */
export function photoImport(recipe: AiRecipe): ImportResult {
  const warnings = [PHOTO_WARNING]
  if (recipe.ingredients.length === 0) {
    warnings.push(
      "We couldn't find the ingredients in the photo. Add them below.",
    )
  }
  if (recipe.steps.length === 0) {
    warnings.push("We couldn't find the steps in the photo. Add them below.")
  }

  return {
    ok: true,
    recipe: toDraft({
      ...recipe,
      imageUrl: '',
      sourceName: '',
      canonicalUrl: '',
    }),
    warnings,
    found: true,
  }
}

/** Normalized links, without duplicates or ones that aren't web pages. */
function keysOf(...links: (string | URL)[]) {
  return [...new Set(links.map(link => urlKey(link)))].filter(
    key => key !== undefined,
  )
}

const isComplete = (recipe: ExtractedRecipe) =>
  recipe.ingredients.length > 0 && recipe.steps.length > 0

const sumOf = (a?: number, b?: number) =>
  a || b ? (a ?? 0) + (b ?? 0) : undefined

/**
 * Fills in what the page's markup left out with what AI read. Without
 * markup, AI's title and description beat the page's metadata, which often
 * carries the site's name.
 */
function withAi(
  recipe: ExtractedRecipe,
  ai: AiRecipe,
  source: RecipeSource,
): ExtractedRecipe {
  const marked = source !== 'none'
  const prepTime = recipe.prepTime ?? ai.prepTime
  const cookTime = recipe.cookTime ?? ai.cookTime
  return {
    ...recipe,
    title: (marked && recipe.title) || ai.title || recipe.title,
    description:
      (marked && recipe.description) || ai.description || recipe.description,
    prepTime,
    cookTime,
    totalTime: recipe.totalTime ?? ai.totalTime ?? sumOf(prepTime, cookTime),
    servings: recipe.servings ?? ai.servings,
    calories: recipe.calories ?? ai.calories,
    tags: recipe.tags.length > 0 ? recipe.tags : ai.tags,
    ingredients:
      recipe.ingredients.length > 0 ? recipe.ingredients : ai.ingredients,
    steps: recipe.steps.length > 0 ? recipe.steps : ai.steps,
  }
}

/**
 * Reads a recipe from a link into an editable draft. Pinterest pins are
 * followed to the page they link to, since pins rarely carry the recipe.
 *
 * With a cache, a page someone imported before isn't read again: the draft
 * comes from what was read then. Pages whose markup leaves out the
 * ingredients or steps are read by AI, when `readWithAi` is given.
 */
export async function importRecipe(
  url: string,
  { fetchPage = defaultFetchPage, cache, readWithAi }: ImportOptions = {},
): Promise<ImportResult> {
  const reuse = async (
    keys: string[],
    warnings: string[] = [],
  ): Promise<ImportResult | undefined> => {
    const found = await cache?.lookup(keys)
    if (!found) return
    await cache?.addUrls(found, keys)
    return {
      ok: true,
      recipe: found.recipe,
      warnings: found.method === 'ai' ? [...warnings, AI_WARNING] : warnings,
      found: true,
    }
  }

  try {
    const reused = await reuse(keysOf(url))
    if (reused) return reused

    let page = await fetchPage(url)
    const keys = keysOf(url, page.url)
    let { recipe, source } = extractRecipe(page.html, page.url)
    const warnings: string[] = []

    if (source === 'none' && isPinterestUrl(page.url)) {
      const pinTarget = findPinSourceUrl(page.html)

      if (pinTarget) {
        const fromPin = (link: string | URL) =>
          `Imported from the original recipe on ${siteOf(link)}, which this pin links to.`
        const reusedPin = await reuse(
          [...keys, ...keysOf(pinTarget)],
          [fromPin(pinTarget)],
        )
        if (reusedPin) return reusedPin

        try {
          page = await fetchPage(pinTarget)
          keys.push(...keysOf(pinTarget, page.url))
          ;({ recipe, source } = extractRecipe(page.html, page.url))
          warnings.push(fromPin(page.url))
        } catch (error) {
          if (!(error instanceof PageFetchError)) throw error
          const site = siteOf(pinTarget)
          warnings.push(
            `This pin links to ${site}, but that page couldn't be read. ${error.message}`,
          )
          // A browser can still read it, from the recipe page itself
          if (error.code === 'REFUSED') {
            warnings.push(
              `To get its ingredients and steps, open the recipe on ${site} and use Save to Feast Planner in your bookmarks.`,
            )
          }
        }
      } else {
        warnings.push(
          "This pin doesn't link to a recipe page we could read. Paste the original recipe's link to get its ingredients and steps.",
        )
      }
    }

    keys.push(...keysOf(recipe.canonicalUrl))
    let method: ReadMethod | undefined =
      source === 'none' ? undefined : 'markup'

    if (!isComplete(recipe)) {
      // Someone may have imported this page through another link
      const reusedPage = await reuse([...new Set(keys)], warnings)
      if (reusedPage) return reusedPage

      // A pin whose page couldn't be read has nothing for AI to read
      const read = isPinterestUrl(page.url)
        ? undefined
        : await readWithAi?.(page.html, page.url)
      if (read && 'recipe' in read) {
        recipe = withAi(recipe, read.recipe, source)
        method = 'ai'
        warnings.push(AI_WARNING)
      } else if (read?.warning) {
        warnings.push(read.warning)
      }
    }

    if (method === undefined) {
      warnings.push(
        "We couldn't find recipe details on this page, so only the title and photo were filled in. Add the ingredients and steps below.",
      )
    } else {
      if (recipe.ingredients.length === 0) {
        warnings.push(
          "We couldn't find the ingredients on this page. Add them below.",
        )
      }
      if (recipe.steps.length === 0) {
        warnings.push(
          "We couldn't find the steps on this page. Add them below.",
        )
      }
    }

    const draft = toDraft(recipe)
    // Only whole recipes are kept, so a page missing a part is read again
    if (method && isComplete(recipe)) {
      await cache?.save({ urls: [...new Set(keys)], recipe: draft, method })
    }

    return { ok: true, recipe: draft, warnings, found: method !== undefined }
  } catch (error) {
    if (error instanceof PageFetchError) {
      return { ok: false, error: error.code, message: error.message }
    }
    throw error
  }
}
