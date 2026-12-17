import 'server-only'
import { extractRecipe } from './extract-recipe'
import { fetchPage as defaultFetchPage, PageFetchError } from './fetch-page'
import { methodSteps } from './method-steps'
import { pageMatches } from './page-matches'
import { pageText } from './page-text'
import { findPinSourceUrl, isPinterestUrl } from './pinterest'
import { headingsFromText } from './step-headings'
import { truncate } from './text'
import { readRecipeFromText } from './text-recipe'
import { urlKey } from './url-key'
import { RECIPE_LIMITS as LIMITS, SITE_URL, SPLIT_WARNING } from '@/constants'
import { isAssistantChatLink } from '@/utils/chat-link'
import { parseIngredient } from '@/utils/parse-ingredient'
import type {
  AiRecipe,
  ExtractedRecipe,
  ImportOptions,
  ImportResult,
  ReadMethod,
  RecipeSource,
  TextRecipe,
} from './types'
import type { RecipeInput } from '@/schemas/recipe-schema'

const AI_WARNING =
  'This recipe was read from the page by AI. Check the ingredients and steps before you save it.'

const TEXT_WARNING =
  'Read from the page’s text, so check the ingredients and steps.'

function siteOf(url: string | URL) {
  return new URL(url).hostname.replace(/^www\./, '')
}

// Feast Planner's own site, whose share links aren't recipe pages to read
const OWN_SITE = siteOf(SITE_URL)

/**
 * Turns away a Feast Planner share link, which adds its recipe from its own
 * page. Reading it would keep the link, and what it gives, in the pages
 * kept for the next person, still working once it was turned off.
 */
function refuseShareLink(link: string | URL) {
  if (!URL.canParse(link)) return
  const url = new URL(link)
  if (siteOf(url) === OWN_SITE && url.pathname.startsWith('/share/')) {
    throw new PageFetchError(
      'SHARE_LINK',
      'That’s a link to a recipe someone shared on Feast Planner. Open it and choose Add to my recipes.',
    )
  }
}

/**
 * Turns away a link to a chat with an AI assistant, such as a ChatGPT share
 * link. Its page has no recipe markup, so it would only be read by AI, at
 * Feast Planner's cost, when the recipe is in the assistant's answer to copy
 * and paste. Checked before anything is looked up, got or read.
 */
function refuseChatLink(link: string | URL) {
  if (!isAssistantChatLink(String(link))) return
  throw new PageFetchError(
    'CHAT_LINK',
    'That’s a link to a chat with an AI assistant. Open it, copy the recipe answer, and choose Paste a recipe.',
  )
}

// Links that aren't recipe pages to read
function refuseLink(link: string | URL) {
  refuseShareLink(link)
  refuseChatLink(link)
}

// Turned away by refuseLink, which stops the whole import
const isRefused = (error: PageFetchError) =>
  error.code === 'SHARE_LINK' || error.code === 'CHAT_LINK'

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

/** A page as it was got for an import, and what was read from it. */
type OwnPage = { recipe: ExtractedRecipe; text: () => string }

/**
 * What's reused of a recipe someone else's browser sent, when this page
 * shows the whole of it: its title, ingredients and steps, which the page
 * was checked for. The rest, which a page could be changed to say, such as
 * its photo or description, is as this page has it.
 */
function shownOn(page: OwnPage, sent: RecipeInput): RecipeInput | undefined {
  if (!pageMatches(sent, page.text())) return
  const { title, ingredients, steps } = sent
  return { ...fitLimits(page.recipe), title, ingredients, steps }
}

/**
 * Reads a recipe from a link into an editable draft. Pinterest pins are
 * followed to the page they link to, since pins rarely carry the recipe.
 * Feast Planner's own share links are turned away, before anything is
 * looked up, got or kept.
 *
 * With a cache, a page someone imported before isn't read again: the draft
 * comes from what was read then. What someone else's browser sent is used
 * only once this page has been got and shows the same recipe; otherwise the
 * page is read as if nothing were kept. Pages whose markup leaves out the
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
  // `page` is the page as got here, once it has been, to check what
  // someone else's browser sent against
  const reuse = async (
    keys: string[],
    warnings: string[] = [],
    page?: OwnPage,
  ): Promise<ImportResult | undefined> => {
    const found = await cache?.lookup(keys)
    if (!found) return
    const kept = found.trusted
      ? found.recipe
      : page && shownOn(page, found.recipe)
    if (!kept) return
    await cache?.addUrls(found, keys)
    // Mostly kept as the page had it, so a method that was one paragraph is
    // split as it is for anyone who reads the page, and warned about, and
    // its ways to cook it are put in their sections in the same way
    const { steps, guessed } = methodSteps(kept.steps)
    return {
      ok: true,
      recipe: { ...kept, steps },
      warnings: [
        ...warnings,
        ...(found.method === 'ai' ? [AI_WARNING] : []),
        ...(guessed ? [SPLIT_WARNING] : []),
      ],
      found: true,
    }
  }

  try {
    refuseLink(url)
    // Before the page is got, only what can be reused as it is
    const reused = await reuse(keysOf(url))
    if (reused) return reused

    let page = await fetchPage(url)
    // As a link to elsewhere can lead to one
    refuseLink(page.url)
    const keys = keysOf(url, page.url)
    let { recipe, source } = extractRecipe(page.html, page.url)
    const warnings: string[] = []

    if (source === 'none' && isPinterestUrl(page.url)) {
      const pinTarget = findPinSourceUrl(page.html)

      if (pinTarget) {
        refuseLink(pinTarget)
        const fromPin = (link: string | URL) =>
          `Imported from the original recipe on ${siteOf(link)}, which this pin links to.`
        const reusedPin = await reuse(
          [...keys, ...keysOf(pinTarget)],
          [fromPin(pinTarget)],
        )
        if (reusedPin) return reusedPin

        try {
          page = await fetchPage(pinTarget)
          // As the pin's link can lead to one
          refuseLink(page.url)
          keys.push(...keysOf(pinTarget, page.url))
          ;({ recipe, source } = extractRecipe(page.html, page.url))
          warnings.push(fromPin(page.url))
        } catch (error) {
          if (!(error instanceof PageFetchError) || isRefused(error)) {
            throw error
          }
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

    // A page sent from a browser can claim another page's canonical link,
    // and what's read from it is kept under that link too. That's harmless:
    // what one person's browser sent is reused for anyone else only when
    // their own page shows the same recipe
    keys.push(...keysOf(recipe.canonicalUrl))
    // A link too long to keep would leave the recipe saying no site it's
    // from, so it wouldn't be marked imported: the page's own link, or the
    // one imported, which always fits, is kept instead
    if (!fitsUrl(recipe.canonicalUrl)) {
      recipe = { ...recipe, canonicalUrl: fitsUrl(page.url.href) || url }
    }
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
      const reusedPage = await reuse([...new Set(keys)], warnings, {
        recipe,
        text: textOfPage,
      })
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
