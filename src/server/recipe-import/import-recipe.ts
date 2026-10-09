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
import { RECIPE_LIMITS as LIMITS } from '@/constants'
import { parseIngredient } from '@/utils/parse-ingredient'
import type { ExtractedRecipe } from './types'
import type { RecipeInput } from '@/schemas/recipe-schema'

export type ImportResult =
  | {
      ok: true
      recipe: RecipeInput
      warnings: string[]
      /** False when the page had no recipe markup, only a title and image. */
      found: boolean
    }
  | { ok: false; error: PageFetchErrorCode; message: string }

function siteOf(url: string | URL) {
  return new URL(url).hostname.replace(/^www\./, '')
}

function fitsUrl(url: string) {
  return url.length <= LIMITS.url ? url : ''
}

function sectionOf(section?: string) {
  return section ? truncate(section, LIMITS.section) : undefined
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

/**
 * Reads a recipe from a link into an editable draft. Pinterest pins are
 * followed to the page they link to, since pins rarely carry the recipe.
 */
export async function importRecipe(
  url: string,
  fetchPage: FetchPage = defaultFetchPage,
): Promise<ImportResult> {
  try {
    const page = await fetchPage(url)
    let { recipe, source } = extractRecipe(page.html, page.url)
    const warnings: string[] = []

    if (source === 'none' && isPinterestUrl(page.url)) {
      const pinTarget = findPinSourceUrl(page.html)

      if (pinTarget) {
        try {
          const original = await fetchPage(pinTarget)
          ;({ recipe, source } = extractRecipe(original.html, original.url))
          warnings.push(
            `Imported from the original recipe on ${siteOf(original.url)}, which this pin links to.`,
          )
        } catch (error) {
          if (!(error instanceof PageFetchError)) throw error
          warnings.push(
            `This pin links to ${siteOf(pinTarget)}, but that page couldn't be read. ${error.message}`,
          )
        }
      } else {
        warnings.push(
          "This pin doesn't link to a recipe page we could read. Paste the original recipe's link to get its ingredients and steps.",
        )
      }
    }

    if (source === 'none') {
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

    return {
      ok: true,
      recipe: toDraft(recipe),
      warnings,
      found: source !== 'none',
    }
  } catch (error) {
    if (error instanceof PageFetchError) {
      return { ok: false, error: error.code, message: error.message }
    }
    throw error
  }
}
