import 'server-only'
import { KEPT_FOR_DAYS, SWAP_IDEAS_LIMIT_REACHED } from './constants'
import { checkIdeas, ideasKey, sameLines, sentOf } from './ideas'
import { askForSwapIdeas, swapIdeasSchema } from './swap-ideas-reader'
import * as repository from './swap-ideas-repository'
import { SWAP_IDEA_LIMITS as LIMITS } from '@/constants'
import {
  aiModel,
  isAiAccessError,
  loggedAiError,
  startAiRead,
} from '@/server/ai'
import { swapTargets } from '@/server/pantry'
import type {
  RawIdeas,
  SentRecipe,
  SwapIdeaLine,
  SwapIdeasFailure,
  SwapIdeasRecipe,
  SwapIdeasResult,
} from './types'
import type { SwapIdeasAsk, SwapIdeasRequest } from '@/schemas/types'

const DAY_MS = 86_400_000

const CHANGED: SwapIdeasFailure = {
  error: 'CHANGED',
  message: 'This recipe has changed. Refresh the page, then try again.',
}
const LIMIT: SwapIdeasFailure = {
  error: 'AI_LIMIT',
  message: SWAP_IDEAS_LIMIT_REACHED,
}
const OFF: SwapIdeasFailure = {
  error: 'AI_UNAVAILABLE',
  message: 'Swap ideas aren’t turned on yet.',
}
const PAUSED: SwapIdeasFailure = {
  error: 'AI_UNAVAILABLE',
  message: 'Swap ideas are paused for today. Try again tomorrow.',
}
// AI Gateway turned the model away: trying again won't help until the model
// or the account changes
const UNAVAILABLE: SwapIdeasFailure = {
  error: 'AI_UNAVAILABLE',
  message: 'Swap ideas aren’t available right now.',
}
const FAILED: SwapIdeasFailure = {
  error: 'AI_FAILED',
  message: 'Feast Planner couldn’t get swap ideas just now. Try again.',
}

// The lines sent, each with its name, its swaps and what it is to the
// pantry, judged among all the recipe's lines, as its needs are
function linesOf(recipe: SwapIdeasRecipe): SwapIdeaLine[] {
  const targets = swapTargets(recipe.ingredients)
  return recipe.ingredients
    .slice(0, LIMITS.lines)
    .map(({ name, swaps = [] }, place) => ({ name, swaps, ...targets[place] }))
}

const keptSince = (now: Date) =>
  new Date(now.getTime() - KEPT_FOR_DAYS * DAY_MS)

// The answer kept for the same ask about the same words, if one was kept
// in the last 90 days and still fits the answer's shape
async function keptAnswer(key: string, now: Date) {
  const kept = await repository.findIdeas(key, keptSince(now))
  const parsed = swapIdeasSchema.safeParse(kept)
  return parsed.success ? parsed.data : undefined
}

// AI's answer, or why there's none, logging what went wrong without the
// request, which has the recipe's words
async function answerOf(
  sent: SentRecipe,
  ask: SwapIdeasAsk,
  model: string,
): Promise<RawIdeas | SwapIdeasFailure> {
  try {
    return await askForSwapIdeas(sent, ask, model)
  } catch (error) {
    if (isAiAccessError(error)) {
      console.error(
        'AI Gateway turned away swap ideas: check RECIPE_AI_MODEL and the AI Gateway account',
        loggedAiError(error),
      )
      return UNAVAILABLE
    }
    console.error('Asking for swap ideas failed', loggedAiError(error))
    return FAILED
  }
}

/**
 * Swap ideas from AI for a recipe the person can see, healthier or other
 * options, for one of its first lines or the whole recipe, while those
 * lines are the ones the page that asks has. An answer kept for the same
 * ask about the same words is used first, whoever asked: it's free, counts
 * toward no limit, and is there with AI off. Otherwise AI is asked, within
 * the person's daily limit and everyone's, and its answer, empty or not, is
 * kept for the next person. Either way the answer is checked as it's
 * given. Nothing about the person is sent or kept with it.
 */
export async function swapIdeasFor(
  userId: number,
  recipe: SwapIdeasRecipe,
  ask: SwapIdeasRequest,
): Promise<SwapIdeasResult> {
  // The lines asked about changed, moved or went since the page loaded
  if (!sameLines(recipe, ask)) return CHANGED

  const sent = sentOf(recipe)
  const key = ideasKey(sent, ask)
  const shown = (raw: RawIdeas) => ({
    ideas: checkIdeas(raw, ask, linesOf(recipe)),
    cut: sent.cut,
  })

  const kept = await keptAnswer(key, new Date())
  if (kept) return shown(kept)

  const model = aiModel()
  if (!model) return OFF

  // Counted before asking, as reads are, so an ask that fails counts too
  const start = await startAiRead(userId, 'SWAP_IDEAS')
  if (start === 'limit') return LIMIT
  if (start === 'paused') return PAUSED

  const answer = await answerOf(sent, ask, model)
  if ('error' in answer) return answer
  await repository.keepIdeas(key, answer)
  return shown(answer)
}

/**
 * Deletes the answers kept over 90 days ago, which are no longer used. The
 * daily clean-up runs it. Gives how many.
 */
export async function deleteOldSwapIdeas(now = new Date()) {
  return { deleted: await repository.deleteOldIdeas(keptSince(now)) }
}
