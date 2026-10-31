import 'server-only'
import { extractRecipe } from './extract-recipe'
import {
  type FetchPage,
  fetchPage as defaultFetchPage,
  PageFetchError,
  type PageFetchErrorCode,
} from './fetch-page'
import { methodSteps } from './method-steps'
import { pageText } from './page-text'
import { findPinSourceUrl, isPinterestUrl } from './pinterest'
import { headingsFromText } from './step-headings'
import { truncate } from './text'
import { readRecipeFromText, type TextRecipe } from './text-recipe'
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

/**
 * What stopped AI reading a page: the day's limit, AI Gateway turning the
 * model away, or anything else, such as taking too long.
 */
export type AiProblemCode = Exclude<ReadErrorCode, 'NOT_A_RECIPE'>

export type ImportResult =
  | {
      ok: true
      recipe: RecipeInput
      warnings: string[]
      /** False when nothing found the recipe, only a title and image. */
      found: boolean
      /**
       * Why AI didn't read the recipe, when that's why it wasn't found: AI
       * was asked, something stopped it, and the page's text had no recipe
       * either. Its message is the one in `warnings`.
       */
      aiProblem?: { error: AiProblemCode; message: string }
    }
  | {
      ok: false
      error: PageFetchErrorCode | ReadErrorCode
      message: string
      /**
       * Whether the person's browser may still get the page the server
       * couldn't, as when the site was slow or turned it away, so it can be
       * saved from there. Only for a page that couldn't be fetched.
       */
      browserMayReach?: boolean
    }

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

/** What came of asking AI to read a page. */
export type AiRead =
  | { recipe: AiRecipe }
  /** AI read the page and found no recipe on it. */
  | { warning?: undefined; reason?: undefined }
  /** Something stopped AI reading it: what to tell the person, and which. */
  | { warning: string; reason: AiProblemCode }

/** Reads the recipe on a page from its text with AI. */
export type ReadWithAi = (text: string, pageUrl: URL) => Promise<AiRead>

export type ImportOptions = {
  fetchPage?: FetchPage
  cache?: ImportCache
  /**
   * The page's text, for AI and for reading the recipe from it when the
   * markup doesn't have it all: by default, read from its HTML, but a
   * browser can send the text it shows.
   */
  readText?: (html: string) => string
  /** Reads the recipe with AI when the page's markup doesn't have it all. */
  readWithAi?: ReadWithAi
}

const AI_WARNING =
  'This recipe was read from the page by AI. Check the ingredients and steps before you save it.'

const TEXT_WARNING =
  'Read from the page’s text, so check the ingredients and steps.'

const SPLIT_WARNING =
  'The method was one paragraph, so it was split into steps. Check them.'

function siteOf(url: string | URL) {
  return new URL(url).hostname.replace(/^www\./, '')
}

const isPinLink = (url: string) =>
  URL.canParse(url) && isPinterestUrl(new URL(url))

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

/** Shapes extracted data to fit the recipe schema's limits. */
function fitLimits(recipe: ExtractedRecipe): RecipeInput {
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

/** A draft of a recipe, and what to warn about in it. */
type Draft = { recipe: RecipeInput; warnings: string[] }

/**
 * Shapes extracted data into a draft that fits the recipe schema's limits.
 * Ways to cook it that its steps label in their text go in sections of
 * their own, and a method that came as one paragraph, or a way to cook it
 * that did, is split into steps first, before the limit on a step's length
 * could cut it short. Where those steps end is a guess, unless they were
 * numbered, so a warning says to check them.
 */
function toDraft(recipe: ExtractedRecipe): Draft {
  const { steps, guessed } = methodSteps(recipe.steps)
  return {
    recipe: fitLimits({ ...recipe, steps }),
    warnings: guessed ? [SPLIT_WARNING] : [],
  }
}

/**
 * What's kept of a recipe for the next person to import it: its method as
 * the page had it, so they're told when it's split too. A step too long to
 * keep whole is kept as it was split instead, so none of it is cut off.
 */
function toKeep(recipe: ExtractedRecipe, draft: Draft): RecipeInput {
  const fits = recipe.steps.every(step => step.text.length <= LIMITS.step)
  return fits ? fitLimits(recipe) : draft.recipe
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

  const draft = toDraft({
    ...recipe,
    imageUrl: '',
    sourceName: '',
    canonicalUrl: '',
  })
  return {
    ok: true,
    recipe: draft.recipe,
    warnings: [...warnings, ...draft.warnings],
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
 * Fills in the ingredients or steps the page's markup left out with what
 * was read from its text, keeping the markup's title, photo and times.
 */
function withText(recipe: ExtractedRecipe, read: TextRecipe): ExtractedRecipe {
  return {
    ...recipe,
    // The dish's name, in place of a headline about it
    title: read.title ?? recipe.title,
    ingredients:
      recipe.ingredients.length > 0 ? recipe.ingredients : read.ingredients,
    steps: recipe.steps.length > 0 ? recipe.steps : read.steps,
  }
}

/**
 * Reads a recipe from a link into an editable draft. Pinterest pins are
 * followed to the page they link to, since pins rarely carry the recipe.
 *
 * With a cache, a page someone imported before isn't read again: the draft
 * comes from what was read then. Pages whose markup leaves out the
 * ingredients or steps are read by AI, when `readWithAi` is given, and
 * otherwise from their text, which isn't kept: it's checked by hand.
 */
export async function importRecipe(
  url: string,
  {
    fetchPage = defaultFetchPage,
    cache,
    readText = pageText,
    readWithAi,
  }: ImportOptions = {},
): Promise<ImportResult> {
  const reuse = async (
    keys: string[],
    warnings: string[] = [],
  ): Promise<ImportResult | undefined> => {
    const found = await cache?.lookup(keys)
    if (!found) return
    await cache?.addUrls(found, keys)
    // Mostly kept as the page had it, so a method that was one paragraph is
    // split as it is for anyone who reads the page, and warned about, and
    // its ways to cook it are put in their sections in the same way
    const { steps, guessed } = methodSteps(found.recipe.steps)
    return {
      ok: true,
      recipe: { ...found.recipe, steps },
      warnings: [
        ...warnings,
        ...(found.method === 'ai' ? [AI_WARNING] : []),
        ...(guessed ? [SPLIT_WARNING] : []),
      ],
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
          // A browser may still read it, from the recipe page itself. Worded
          // for someone already using the extension, too.
          if (error.browserMayReach) {
            warnings.push(
              "Open the recipe's own page and save it from there, with the Feast Planner extension or the Save to Feast Planner bookmark.",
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
    let method: ReadMethod | 'text' | undefined =
      source === 'none' ? undefined : 'markup'
    let aiProblem: Extract<ImportResult, { ok: true }>['aiProblem']

    // The page's text, read once, for headings and for what the markup lacks
    let pageTextRead: string | undefined
    const textOfPage = () => (pageTextRead ??= readText(page.html))

    // Headings a recipe card shows between its steps but leaves out of its
    // markup, such as each way to cook it
    const unsectioned =
      recipe.steps.length > 0 && recipe.steps.every(step => !step.section)
    if (method === 'markup' && unsectioned) {
      recipe = {
        ...recipe,
        steps: headingsFromText(recipe.steps, textOfPage()),
      }
    }

    if (!isComplete(recipe)) {
      // Someone may have imported this page through another link
      const reusedPage = await reuse([...new Set(keys)], warnings)
      if (reusedPage) return reusedPage
    }

    // A pin whose page couldn't be read has nothing to read the recipe from
    if (!isComplete(recipe) && !isPinterestUrl(page.url)) {
      const text = textOfPage()
      const read = await readWithAi?.(text, page.url)
      if (read && 'recipe' in read) {
        recipe = withAi(recipe, read.recipe, source)
        method = 'ai'
        warnings.push(AI_WARNING)
      } else {
        const fromText = readRecipeFromText(text, recipe.title)
        if (fromText) {
          recipe = withText(recipe, fromText)
          method = 'text'
          warnings.push(TEXT_WARNING)
        } else if (read?.reason) {
          aiProblem = { error: read.reason, message: read.warning }
        }
        // Why AI didn't, for the review form to say
        if (read?.warning) warnings.push(read.warning)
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
    warnings.push(...draft.warnings)
    // Only whole recipes are kept, so a page missing a part is read again.
    // What's read from a page's text is the reader's best guess, so it's
    // left for the next person to read again, by AI if they can.
    if ((method === 'markup' || method === 'ai') && isComplete(recipe)) {
      await cache?.save({
        urls: [...new Set(keys)],
        recipe: toKeep(recipe, draft),
        method,
      })
    }

    return {
      ok: true,
      recipe: draft.recipe,
      warnings,
      found: method !== undefined,
      ...(aiProblem && { aiProblem }),
    }
  } catch (error) {
    if (error instanceof PageFetchError) {
      return {
        ok: false,
        error: error.code,
        message: error.message,
        // A pin sent from a browser is fetched again here, to follow it to
        // its recipe, so a browser can't get one the server couldn't
        browserMayReach: error.browserMayReach && !isPinLink(url),
      }
    }
    throw error
  }
}
