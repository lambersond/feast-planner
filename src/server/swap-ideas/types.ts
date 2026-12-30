import type { SWAP_HOWS, SWAP_REASONS } from '@/constants'
import type { SwapIdeas } from '@/schemas/types'
import type { RecipeLine, SwapTarget } from '@/server/pantry'

/** A recipe as swap ideas are asked for it: its title and lines. */
export type SwapIdeasRecipe = { title: string; ingredients: RecipeLine[] }

/**
 * A recipe as it's sent to AI: its title, and its first lines, each its
 * amount and name, with whether it had more.
 */
export type SentRecipe = { title: string; lines: string[]; cut: boolean }

/**
 * One swap as AI gave it: the line it's for, numbered from 1 as it's sent,
 * what to use, what makes it healthier and how much to use, or 'none'.
 */
export type RawIdea = {
  line: number
  use: string
  reason: (typeof SWAP_REASONS)[number] | 'none'
  how: (typeof SWAP_HOWS)[number] | 'none'
}

/** AI's answer, as its schema parses it, before the check. */
export type RawIdeas = { ideas: RawIdea[] }

/**
 * A line a swap idea can be for: its name, the swaps the recipe offers on
 * it, as written, and what it is to the pantry.
 */
export type SwapIdeaLine = SwapTarget & { name: string; swaps: string[] }

/**
 * Why there are no swap ideas: the lines asked about have changed since the
 * page loaded, the person's limit, AI not being turned on, paused or
 * available, or anything else, such as taking too long.
 */
export type SwapIdeasErrorCode =
  'CHANGED' | 'AI_LIMIT' | 'AI_UNAVAILABLE' | 'AI_FAILED'

/** Why there are no swap ideas, in words to show. */
export type SwapIdeasFailure = { error: SwapIdeasErrorCode; message: string }

/** Swap ideas for a recipe, or why there are none. */
export type SwapIdeasResult = SwapIdeas | SwapIdeasFailure
