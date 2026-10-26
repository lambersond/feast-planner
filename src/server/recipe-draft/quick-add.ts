import 'server-only'
import { saveDraft } from './draft-service'
import { AI_READS_PER_DAY } from '@/constants'
import { recipeSchema, type RecipeInput } from '@/schemas/recipe-schema'
import { recipeService } from '@/server/recipe'
import {
  type AiProblemCode,
  type BrowserPage,
  importPageFor,
} from '@/server/recipe-import'

/** What came of adding a page's recipe straight away, as the extension does. */
export type QuickAddResult =
  /** Saved as a private recipe. */
  | { status: 'added'; recipe: { id: number; title: string } }
  /** Saved before, so not saved again. */
  | { status: 'saved'; recipe: { id: number; title: string } }
  /** Missing something, so kept as a draft to finish, and why. */
  | {
      status: 'draft'
      draft: { id: number; title: string }
      problems: string[]
    }
  /** Not enough of a recipe to keep: no title, or no ingredients or steps. */
  | { status: 'none'; message: string }
  /** The page couldn't be read at all, or AI couldn't read its recipe. */
  | { status: 'failed'; error: string; message: string }

const NO_RECIPE = 'No recipe found on this page.'

// Why the recipe wasn't read, for the extension's popup, which shows on the
// recipe's own site and so names Feast Planner
const AI_PROBLEMS: Record<AiProblemCode, string> = {
  AI_LIMIT: `Feast Planner can read up to ${AI_READS_PER_DAY} pages a day with AI for you, and today's are used up. Try again tomorrow, or add it by hand in Feast Planner.`,
  AI_UNAVAILABLE:
    'Feast Planner can’t read this page right now: reading recipes with AI isn’t working. Try again later, or add it by hand.',
  AI_FAILED: 'Feast Planner couldn’t read this page just now. Try again.',
}

// What's missing, or doesn't fit, in a few words for the extension
function problemsOf(recipe: RecipeInput) {
  const problems = []
  if (recipe.ingredients.length === 0) problems.push('No ingredients found')
  if (recipe.steps.length === 0) problems.push('No steps found')
  const parsed = recipeSchema.safeParse(recipe)
  if (!parsed.success) {
    problems.push(...parsed.error.issues.map(issue => issue.message))
  }
  return [...new Set(problems)]
}

/**
 * Adds the recipe on a page someone's browser sent, without them leaving
 * the page: saved as a private recipe when it has a title, ingredients and
 * steps; kept as a draft when it has a title and only some of them; and not
 * kept when it has less, saying why when AI was stopped from reading it. A
 * recipe saved before isn't saved again.
 */
export async function quickAdd(
  userId: number,
  page: BrowserPage,
): Promise<QuickAddResult> {
  const result = await importPageFor(userId, page)
  if (!result.ok) {
    return { status: 'failed', error: result.error, message: result.message }
  }

  const { recipe, warnings, aiProblem } = result
  const title = recipe.title.trim()
  if (
    !title ||
    (recipe.ingredients.length === 0 && recipe.steps.length === 0)
  ) {
    // Not "no recipe": AI might have found one, had it read the page
    if (aiProblem) {
      return {
        status: 'failed',
        error: aiProblem.error,
        message: AI_PROBLEMS[aiProblem.error],
      }
    }
    return { status: 'none', message: NO_RECIPE }
  }

  const saved = await recipeService.findSavedFromSource(
    userId,
    recipe.sourceUrl ?? '',
  )
  if (saved) {
    return { status: 'saved', recipe: { id: saved.id, title: saved.title } }
  }

  const problems = problemsOf(recipe)
  const parsed = recipeSchema.safeParse({ ...recipe, public: false })
  if (problems.length === 0 && parsed.success) {
    const created = await recipeService.createRecipe(userId, parsed.data)
    if (!('error' in created)) {
      return {
        status: 'added',
        recipe: { id: created.id, title: created.title },
      }
    }
  }

  const draft = await saveDraft(userId, recipe, warnings)
  return {
    status: 'draft',
    draft: { id: draft.id, title: draft.title },
    problems,
  }
}
