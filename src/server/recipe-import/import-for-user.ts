import 'server-only'
import { isAiAccessError } from './ai-errors'
import { readRecipeFromPhotos, readRecipeWithAi } from './ai-reader'
import {
  addImportUrls,
  countAiReads,
  findImport,
  recordAiRead,
  saveImport,
} from './import-cache'
import { importRecipe, photoImport } from './import-recipe'
import { fitText, pageText } from './page-text'
import { isPinterestUrl } from './pinterest'
import { AI_READS_PER_DAY } from '@/constants'
import type {
  BrowserPage,
  ImportCache,
  ImportResult,
  ReadWithAi,
  RecipePhoto,
} from './types'

const DAY_MS = 86_400_000

/**
 * The pages read before, for this person. What the server reads is kept
 * for anyone who imports the page next, and what their browser sends is
 * kept too, saying they sent it, for them, and for anyone else whose own
 * page shows the same recipe. The cache only saves work, so when it fails
 * the page is just read again.
 */
function cacheFor(
  userId: number,
  { fromBrowser }: { fromBrowser: boolean },
): ImportCache {
  return {
    lookup: async urls => {
      try {
        return await findImport(urls, userId)
      } catch (error) {
        console.error('Looking up an earlier import failed', error)
      }
    },
    addUrls: async (found, urls) => {
      // A browser can send a page under any link, which mustn't lead to
      // what the server read for another page
      if (fromBrowser) return
      try {
        await addImportUrls(found, urls)
      } catch (error) {
        console.error('Adding links to an earlier import failed', error)
      }
    },
    save: async entry => {
      try {
        await saveImport(entry, fromBrowser ? userId : undefined)
      } catch (error) {
        console.error('Keeping an import failed', error)
      }
    },
  }
}

/**
 * The AI Gateway model that reads pages without recipe markup, such as
 * `anthropic/claude-haiku-5.5`. Leaving it unset turns AI reading off.
 */
function aiModel() {
  return process.env.RECIPE_AI_MODEL?.trim() || undefined
}

/**
 * The AI Gateway model that reads recipe photos, which has to read images.
 * Handwriting and cookbook pages are harder to read than a page's text, so
 * it can be a stronger model than pages get, such as
 * `anthropic/claude-sonnet-5.5`. Unset, photos use the page model.
 */
function photoModel() {
  return process.env.RECIPE_PHOTO_MODEL?.trim() || aiModel()
}

/**
 * Reads pages with AI for someone, within their daily limit. When AI doesn't
 * read one, its warning says why and its reason which problem it was.
 */
function aiReaderFor(userId: number): ReadWithAi | undefined {
  const model = aiModel()
  if (!model) return

  return async (text, pageUrl) => {
    const since = new Date(Date.now() - DAY_MS)
    if ((await countAiReads(userId, since)) >= AI_READS_PER_DAY) {
      return {
        warning: `AI reads up to ${AI_READS_PER_DAY} pages a day for each person, and you've reached that today.`,
        reason: 'AI_LIMIT',
      }
    }

    // Counted before reading, so pages without a recipe count too
    await recordAiRead(userId)
    try {
      const recipe = await readRecipeWithAi(text, pageUrl, model)
      return recipe ? { recipe } : {}
    } catch (error) {
      if (isAiAccessError(error)) {
        console.error(
          'AI Gateway turned away reading a page: check RECIPE_AI_MODEL and the AI Gateway account',
          error,
        )
        return {
          warning: "AI reading isn't available right now.",
          reason: 'AI_UNAVAILABLE',
        }
      }
      console.error('Reading a recipe with AI failed', error)
      return {
        warning: "AI couldn't read this page just now.",
        reason: 'AI_FAILED',
      }
    }
  }
}

/**
 * Imports a recipe for someone. A page imported before comes from what was
 * read then, as `cacheFor` says; otherwise the page is read, by AI too when
 * its markup doesn't have the whole recipe, and from its text when AI
 * doesn't.
 */
export function importRecipeFor(userId: number, url: string) {
  return importRecipe(url, {
    cache: cacheFor(userId, { fromBrowser: false }),
    readWithAi: aiReaderFor(userId),
  })
}

/**
 * Imports a recipe from a page someone's browser sent, for sites that turn
 * the server away. It's read like a downloaded page, by AI too when its
 * markup doesn't have the whole recipe, and from the text the browser sent
 * when AI doesn't, and what's read is kept saying who sent it.
 */
export function importPageFor(userId: number, page: BrowserPage) {
  const pageUrl = new URL(page.url)
  // A pin only links to the recipe, so it's followed as when its link is pasted
  if (isPinterestUrl(pageUrl)) return importRecipeFor(userId, page.url)

  // What the browser showed, which has what scripts added to the page
  const text = page.text?.trim() ? fitText(page.text) : undefined

  return importRecipe(page.url, {
    fetchPage: async () => ({ html: page.html, url: pageUrl }),
    cache: cacheFor(userId, { fromBrowser: true }),
    readText: html => text ?? pageText(html),
    readWithAi: aiReaderFor(userId),
  })
}

/**
 * Reads a recipe from photos of it, such as a cookbook page, with AI. The
 * photos are only read, never kept. They count towards the same daily limit
 * as pages AI reads.
 */
export async function importPhotosFor(
  userId: number,
  photos: RecipePhoto[],
): Promise<ImportResult> {
  const model = photoModel()
  if (!model) {
    return {
      ok: false,
      error: 'AI_UNAVAILABLE',
      message: "Reading recipes from photos isn't turned on yet.",
    }
  }

  const since = new Date(Date.now() - DAY_MS)
  if ((await countAiReads(userId, since)) >= AI_READS_PER_DAY) {
    return {
      ok: false,
      error: 'AI_LIMIT',
      message: `AI reads up to ${AI_READS_PER_DAY} pages and photos a day for each person, and you've reached that today. Try again tomorrow, or fill the recipe in by hand.`,
    }
  }

  // Counted before reading, so photos without a recipe count too
  await recordAiRead(userId)
  try {
    const recipe = await readRecipeFromPhotos(photos, model)
    if (recipe) return photoImport(recipe)
    return {
      ok: false,
      error: 'NOT_A_RECIPE',
      message:
        "We couldn't find a recipe in that photo. Try a closer, sharper shot of the whole recipe.",
    }
  } catch (error) {
    // Trying again won't help until the model or the account changes
    if (isAiAccessError(error)) {
      console.error(
        'AI Gateway turned away reading photos: check RECIPE_PHOTO_MODEL (or RECIPE_AI_MODEL) and the AI Gateway account',
        error,
      )
      return {
        ok: false,
        error: 'AI_UNAVAILABLE',
        message: "Reading recipes from photos isn't available right now.",
      }
    }
    console.error('Reading a recipe from photos failed', error)
    return {
      ok: false,
      error: 'AI_FAILED',
      message: "Feast Planner couldn't read the photo just now. Try again.",
    }
  }
}
