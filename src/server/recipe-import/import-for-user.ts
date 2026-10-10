import 'server-only'
import { readRecipeWithAi } from './ai-reader'
import {
  addImportUrls,
  countAiReads,
  findImport,
  recordAiRead,
  saveImport,
} from './import-cache'
import {
  type ImportCache,
  importRecipe,
  type ReadWithAi,
} from './import-recipe'
import { AI_READS_PER_DAY } from '@/constants'

const DAY_MS = 86_400_000

// The cache only saves work, so when it fails the page is just read again
const cache: ImportCache = {
  lookup: async urls => {
    try {
      return await findImport(urls)
    } catch (error) {
      console.error('Looking up an earlier import failed', error)
    }
  },
  addUrls: async (found, urls) => {
    try {
      await addImportUrls(found, urls)
    } catch (error) {
      console.error('Adding links to an earlier import failed', error)
    }
  },
  save: async entry => {
    try {
      await saveImport(entry)
    } catch (error) {
      console.error('Keeping an import failed', error)
    }
  },
}

/**
 * The AI Gateway model that reads pages without recipe markup, such as
 * `anthropic/claude-haiku-5.5`. Leaving it unset turns AI reading off.
 */
function aiModel() {
  return process.env.RECIPE_AI_MODEL?.trim() || undefined
}

function aiReaderFor(userId: number): ReadWithAi | undefined {
  const model = aiModel()
  if (!model) return

  return async (html, pageUrl) => {
    const since = new Date(Date.now() - DAY_MS)
    if ((await countAiReads(userId, since)) >= AI_READS_PER_DAY) {
      return {
        warning: `AI reads up to ${AI_READS_PER_DAY} pages a day for each person, and you've reached that today.`,
      }
    }

    // Counted before reading, so pages without a recipe count too
    await recordAiRead(userId)
    try {
      const recipe = await readRecipeWithAi(html, pageUrl, model)
      return recipe ? { recipe } : {}
    } catch (error) {
      console.error('Reading a recipe with AI failed', error)
      return { warning: "AI couldn't read this page just now." }
    }
  }
}

/**
 * Imports a recipe for someone. A page anyone imported before comes from
 * what was read then; otherwise the page is read, by AI too when its markup
 * doesn't have the whole recipe.
 */
export function importRecipeFor(userId: number, url: string) {
  return importRecipe(url, { cache, readWithAi: aiReaderFor(userId) })
}
